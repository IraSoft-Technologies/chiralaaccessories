import { prisma } from "@/lib/prisma";
import {
  convertOrderReservationsToSaleTx,
  releaseOrderStockTx,
} from "./inventory.service";
import { dispatchNotification } from "./notification.service";

export interface JobRunSummary {
  ranAt: string;
  activatedFlashSales: number;
  expiredFlashSales: number;
  expiredReservations: number;
  expiredMemberships: number;
  membershipRemindersSent: number;
}

/**
 * Idempotent background maintenance jobs.
 * Can be invoked via /api/v1/admin/jobs/tick, cron, or scripts/run-jobs.ts.
 */
export async function runScheduledJobs(): Promise<JobRunSummary> {
  const now = new Date();

  // 1. Activate scheduled flash sales whose start window has arrived
  const activated = await prisma.flashSale.updateMany({
    where: {
      status: "SCHEDULED",
      startAt: { lte: now },
      endAt: { gt: now },
    },
    data: { status: "ACTIVE" },
  });

  // 2. Expire active/scheduled flash sales past endAt
  const expiredSales = await prisma.flashSale.updateMany({
    where: {
      status: { in: ["ACTIVE", "SCHEDULED"] },
      endAt: { lte: now },
    },
    data: { status: "EXPIRED" },
  });

  // 3. Release expired stock reservations & mark unpaid orders as PAYMENT_FAILED
  const expiredResOrders = await prisma.stockReservation.findMany({
    where: { status: "ACTIVE", expiresAt: { lte: now } },
    select: { orderId: true },
    distinct: ["orderId"],
  });

  let expiredReservationsCount = 0;
  for (const row of expiredResOrders) {
    if (!row.orderId) continue;
    const oid = row.orderId;
    await prisma.$transaction(async (tx) => {
      await releaseOrderStockTx(
        tx,
        oid,
        "EXPIRED",
        "Payment deadline expired; reserved stock released."
      );
      const order = await tx.order.findUnique({ where: { id: oid } });
      if (order && order.orderStatus === "PENDING" && order.paymentStatus === "PENDING") {
        await tx.order.update({
          where: { id: oid },
          data: {
            orderStatus: "PAYMENT_FAILED",
            paymentStatus: "FAILED",
          },
        });
        await tx.orderStatusHistory.create({
          data: {
            orderId: oid,
            previousStatus: "PENDING",
            newStatus: "PAYMENT_FAILED",
            note: "Reservation expired before payment completion.",
          },
        });
      }
      expiredReservationsCount += 1;
    });
  }

  // 4. Expire memberships past endDate
  const expiringMemberships = await prisma.membership.findMany({
    where: { status: "ACTIVE", endDate: { lte: now } },
    include: { customer: true, plan: true },
  });

  for (const m of expiringMemberships) {
    await prisma.$transaction(async (tx) => {
      const res = await tx.membership.updateMany({
        where: { id: m.id, status: "ACTIVE" },
        data: { status: "EXPIRED" },
      });
      if (res.count === 0) return;
      await tx.membershipHistory.create({
        data: {
          membershipId: m.id,
          previousStatus: "ACTIVE",
          newStatus: "EXPIRED",
          reason: "Membership validity period ended automatically.",
        },
      });
    });

    await dispatchNotification({
      customerId: m.customerId,
      eventCode: "MEMBERSHIP_EXPIRED",
      channel: "WHATSAPP",
      recipient: m.customer.mobileNumber,
      body: `Hello ${m.customer.fullName}, your Chirala Accessories ${m.plan.name} membership (${m.membershipNumber}) has expired. Renew anytime to continue enjoying member pricing!`,
      templateName: "membership_expired",
      templateParams: [m.customer.fullName, m.plan.name],
    });
  }

  // 5. Reminder for memberships expiring within 3 days (skip if reminded in last 48h)
  const threeDaysLater = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);
  const twoDaysAgo = new Date(now.getTime() - 48 * 60 * 60 * 1000);
  const soonExpiring = await prisma.membership.findMany({
    where: {
      status: "ACTIVE",
      endDate: { gt: now, lte: threeDaysLater },
    },
    include: { customer: true, plan: true },
  });

  let remindersSent = 0;
  for (const m of soonExpiring) {
    const recent = await prisma.notification.findFirst({
      where: {
        customerId: m.customerId,
        eventCode: "MEMBERSHIP_EXPIRING_SOON",
        createdAt: { gte: twoDaysAgo },
      },
    });
    if (recent) continue;

    await dispatchNotification({
      customerId: m.customerId,
      eventCode: "MEMBERSHIP_EXPIRING_SOON",
      channel: "WHATSAPP",
      recipient: m.customer.mobileNumber,
      body: `Reminder: Your Chirala Accessories ${m.plan.name} membership (${m.membershipNumber}) expires soon. Renew early to keep exclusive discounts active!`,
      templateName: "membership_expiring_soon",
      templateParams: [m.customer.fullName, m.plan.name],
    });
    remindersSent += 1;
  }

  return {
    ranAt: now.toISOString(),
    activatedFlashSales: activated.count,
    expiredFlashSales: expiredSales.count,
    expiredReservations: expiredReservationsCount,
    expiredMemberships: expiringMemberships.length,
    membershipRemindersSent: remindersSent,
  };
}

// Re-export helper so payment flows can share clean confirm logic
export { convertOrderReservationsToSaleTx };
