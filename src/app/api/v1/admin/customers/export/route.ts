import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdminAny } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/constants";
import { handleApiError } from "@/lib/api-response";
import { toCsv } from "@/lib/csv";
import { recordAuditLog } from "@/services/audit.service";

export async function GET(req: Request) {
  try {
    const admin = await requireAdminAny([
      PERMISSIONS.CUSTOMERS_EXPORT,
      PERMISSIONS.REPORTS_EXPORT,
      PERMISSIONS.CUSTOMERS_MANAGE,
    ]);
    const sp = new URL(req.url).searchParams;
    const q = sp.get("q")?.trim();
    const status = sp.get("status")?.trim();
    const flashEmail = sp.get("flashEmail")?.trim();

    const where: Prisma.CustomerWhereInput = {
      ...(status && status !== "ALL"
        ? { status: status as "ACTIVE" | "SUSPENDED" | "DELETED" }
        : {}),
      ...(flashEmail === "SUBSCRIBED"
        ? { flashSaleEmailOptIn: true }
        : flashEmail === "UNSUBSCRIBED"
          ? { flashSaleEmailOptIn: false }
          : {}),
      ...(q
        ? {
            OR: [
              { fullName: { contains: q, mode: "insensitive" } },
              { mobileNumber: { contains: q } },
              { email: { contains: q, mode: "insensitive" } },
              { customerCode: { contains: q, mode: "insensitive" } },
            ],
          }
        : {}),
    };

    const customers = await prisma.customer.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 5000,
      include: {
        memberships: {
          where: { status: "ACTIVE" },
          take: 1,
          include: { plan: { select: { name: true } } },
        },
        _count: { select: { orders: true } },
      },
    });

    const rows = customers.map((c) => ({
      customerCode: c.customerCode,
      fullName: c.fullName,
      email: c.email || "",
      mobileNumber: c.mobileNumber || "",
      status: c.status,
      activePlan: c.memberships[0]?.plan.name || "Regular",
      ordersCount: c._count.orders,
      flashSaleEmailOptIn: c.flashSaleEmailOptIn ? "SUBSCRIBED" : "UNSUBSCRIBED",
      marketingOptIn: c.marketingOptIn ? "YES" : "NO",
      consentAt: c.consentAt?.toISOString().slice(0, 10) || "",
      unsubscribedAt: c.unsubscribedAt?.toISOString().slice(0, 10) || "",
      createdAt: c.createdAt.toISOString().slice(0, 10),
    }));

    const csv = toCsv(
      rows,
      [
        { key: "customerCode", header: "Customer Code" },
        { key: "fullName", header: "Full Name" },
        { key: "email", header: "Email" },
        { key: "mobileNumber", header: "Mobile" },
        { key: "status", header: "Status" },
        { key: "activePlan", header: "Membership" },
        { key: "ordersCount", header: "Orders" },
        { key: "flashSaleEmailOptIn", header: "Flash Sale Email" },
        { key: "marketingOptIn", header: "WhatsApp Marketing Opt-In" },
        { key: "consentAt", header: "Consent Date" },
        { key: "unsubscribedAt", header: "Unsubscribed Date" },
        { key: "createdAt", header: "Registered Date" },
      ],
      true
    );

    await recordAuditLog({
      adminUserId: admin.id,
      action: "CUSTOMERS_EXPORTED",
      entityType: "Customer",
      summary: `Exported ${rows.length} customer record(s) to CSV/Excel`,
    });

    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="chirala-customers.csv"',
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
