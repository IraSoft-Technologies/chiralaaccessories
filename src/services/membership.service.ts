import { prisma } from "@/lib/prisma";
import { ConflictError, NotFoundError } from "@/lib/errors";
import { generateCode } from "@/lib/utils";
import { createPaymentOrder } from "@/integrations/razorpay";
import { dispatchCustomerNotification } from "./notification.service";
import type { PaymentMethod, MembershipStatus } from "@prisma/client";

export async function initiateMembershipPurchase(params: {
  customerId: string;
  planId: string;
  paymentMethod: PaymentMethod;
  manualReferenceUtr?: string | null;
}) {
  const [customer, plan] = await Promise.all([
    prisma.customer.findUnique({ where: { id: params.customerId } }),
    prisma.membershipPlan.findUnique({ where: { id: params.planId } }),
  ]);
  if (!customer) throw new NotFoundError("Customer not found");
  if (!plan || !plan.isActive) {
    throw new NotFoundError("Membership plan not found or inactive");
  }

  const membershipNumber = generateCode("CA-MEM");
  const fee = Number(plan.fee);

  const membership = await prisma.$transaction(async (tx) => {
    const created = await tx.membership.create({
      data: {
        membershipNumber,
        customerId: customer.id,
        planId: plan.id,
        status: "PENDING",
        paymentStatus:
          params.paymentMethod === "MANUAL_UPI"
            ? "AWAITING_VERIFICATION"
            : "PENDING",
        feeSnapshot: plan.fee,
      },
      include: { plan: true },
    });

    await tx.membershipHistory.create({
      data: {
        membershipId: created.id,
        previousStatus: null,
        newStatus: "PENDING",
        reason: `Customer initiated ${plan.name} membership purchase.`,
      },
    });

    return created;
  });

  if (fee === 0) {
    return activateMembership(membership.id, null, "Free membership plan auto-activated");
  }

  if (params.paymentMethod === "MANUAL_UPI") {
    const payment = await prisma.membershipPayment.create({
      data: {
        membershipId: membership.id,
        customerId: customer.id,
        method: "MANUAL_UPI",
        status: "AWAITING_VERIFICATION",
        amount: plan.fee,
        manualReferenceUtr: params.manualReferenceUtr || null,
      },
    });
    return { membership, payment, paymentOrder: null };
  }

  const paymentOrder = await createPaymentOrder({
    receipt: membershipNumber,
    amountInr: fee,
    notes: {
      type: "MEMBERSHIP",
      membershipId: membership.id,
      membershipNumber,
    },
  });

  const payment = await prisma.membershipPayment.create({
    data: {
      membershipId: membership.id,
      customerId: customer.id,
      method: params.paymentMethod,
      status: "PENDING",
      amount: plan.fee,
      providerOrderId: paymentOrder.providerOrderId,
    },
  });

  return { membership, payment, paymentOrder };
}

export async function activateMembership(
  membershipId: string,
  adminUserId: string | null,
  reason = "Payment verified; membership activated"
) {
  const existing = await prisma.membership.findUnique({
    where: { id: membershipId },
    include: { plan: true, customer: true },
  });
  if (!existing) throw new NotFoundError("Membership not found");
  if (existing.status === "ACTIVE") {
    throw new ConflictError("Membership is already active.");
  }

  const now = new Date();
  // If customer already has another active membership ending later, stack from that end date
  const latestActive = await prisma.membership.findFirst({
    where: {
      customerId: existing.customerId,
      id: { not: existing.id },
      status: "ACTIVE",
      endDate: { gt: now },
    },
    orderBy: { endDate: "desc" },
  });

  const startDate = latestActive?.endDate ?? now;
  const endDate = new Date(
    startDate.getTime() + existing.plan.validityDays * 24 * 60 * 60 * 1000
  );

  const updated = await prisma.$transaction(async (tx) => {
    const m = await tx.membership.update({
      where: { id: membershipId },
      data: {
        status: "ACTIVE",
        paymentStatus: "PAID",
        startDate,
        endDate,
      },
      include: { plan: true, customer: true },
    });

    await tx.membershipPayment.updateMany({
      where: {
        membershipId,
        status: { in: ["PENDING", "AWAITING_VERIFICATION"] },
      },
      data: {
        status: "PAID",
        verifiedAt: now,
        verifiedById: adminUserId,
      },
    });

    await tx.membershipHistory.create({
      data: {
        membershipId,
        previousStatus: existing.status,
        newStatus: "ACTIVE",
        reason,
        changedById: adminUserId,
      },
    });

    return m;
  });

  await dispatchCustomerNotification({
    customer: updated.customer,
    eventCode: "MEMBERSHIP_ACTIVATED",
    subject: `Welcome to ${updated.plan.name} – Chirala Accessories`,
    body: `Welcome to Chirala Accessories ${updated.plan.name}! Your membership (${updated.membershipNumber}) is now ACTIVE. Enjoy member-exclusive pricing on all eligible products.`,
    templateName: "membership_activated",
    templateParams: [updated.customer.fullName, updated.plan.name, updated.membershipNumber],
  });

  return { membership: updated, payment: null, paymentOrder: null };
}

export async function updateMembershipStatusAdmin(params: {
  membershipId: string;
  action: "ACTIVATE" | "EXTEND" | "SUSPEND" | "CANCEL";
  extendDays?: number;
  reason: string;
  adminUserId: string;
}) {
  const existing = await prisma.membership.findUnique({
    where: { id: params.membershipId },
    include: { plan: true },
  });
  if (!existing) throw new NotFoundError("Membership not found");

  if (params.action === "ACTIVATE") {
    return (await activateMembership(params.membershipId, params.adminUserId, params.reason))
      .membership;
  }

  return prisma.$transaction(async (tx) => {
    let nextStatus: MembershipStatus = existing.status;
    let nextEndDate = existing.endDate;

    if (params.action === "EXTEND") {
      const days = Math.max(1, params.extendDays ?? existing.plan.validityDays);
      const base =
        existing.endDate && existing.endDate > new Date()
          ? existing.endDate
          : new Date();
      nextEndDate = new Date(base.getTime() + days * 24 * 60 * 60 * 1000);
      nextStatus = "ACTIVE";
    } else if (params.action === "SUSPEND") {
      nextStatus = "SUSPENDED";
    } else if (params.action === "CANCEL") {
      nextStatus = "CANCELLED";
    }

    const updated = await tx.membership.update({
      where: { id: params.membershipId },
      data: {
        status: nextStatus,
        endDate: nextEndDate,
        notes: params.reason,
      },
      include: { plan: true, customer: true },
    });

    await tx.membershipHistory.create({
      data: {
        membershipId: params.membershipId,
        previousStatus: existing.status,
        newStatus: nextStatus,
        reason: params.reason,
        changedById: params.adminUserId,
      },
    });

    return updated;
  });
}
