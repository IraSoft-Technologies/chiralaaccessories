import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/constants";
import { ok, handleApiError } from "@/lib/api-response";

export async function GET() {
  try {
    await requireAdmin(PERMISSIONS.DASHBOARD_VIEW);

    const now = new Date();
    const startOfDay = new Date(now);
    startOfDay.setHours(0, 0, 0, 0);
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    const [
      paidOrdersAgg,
      todayOrdersAgg,
      totalOrders,
      pendingOrders,
      completedOrders,
      totalProducts,
      inventories,
      registeredCustomers,
      activeMemberships,
      expiredMemberships,
      membershipRevenueAgg,
      recentOrders,
      activeFlashSales,
      whatsappEnquiriesNew,
      pendingManualPayments,
    ] = await Promise.all([
      prisma.order.aggregate({
        where: { paymentStatus: { in: ["PAID", "PARTIALLY_REFUNDED"] } },
        _sum: { grandTotal: true },
      }),
      prisma.order.aggregate({
        where: {
          createdAt: { gte: startOfDay },
          orderStatus: { notIn: ["CANCELLED", "PAYMENT_FAILED"] },
        },
        _sum: { grandTotal: true },
        _count: true,
      }),
      prisma.order.count(),
      prisma.order.count({
        where: { orderStatus: { in: ["PENDING", "CONFIRMED", "PROCESSING"] } },
      }),
      prisma.order.count({ where: { orderStatus: "DELIVERED" } }),
      prisma.product.count({ where: { status: { not: "ARCHIVED" } } }),
      prisma.inventory.findMany({
        include: { product: { select: { name: true, productCode: true, trackInventory: true } } },
      }),
      prisma.customer.count({ where: { status: "ACTIVE" } }),
      prisma.membership.count({ where: { status: "ACTIVE", endDate: { gt: now } } }),
      prisma.membership.count({ where: { status: "EXPIRED" } }),
      prisma.membershipPayment.aggregate({
        where: { status: "PAID" },
        _sum: { amount: true },
      }),
      prisma.order.findMany({
        where: { createdAt: { gte: sevenDaysAgo } },
        select: { createdAt: true, grandTotal: true, orderStatus: true, source: true },
        orderBy: { createdAt: "asc" },
      }),
      prisma.flashSale.findMany({
        where: { status: "ACTIVE" },
        include: { items: true },
      }),
      prisma.whatsAppEnquiry.count({ where: { status: "NEW" } }),
      prisma.payment.count({ where: { status: "AWAITING_VERIFICATION" } }),
    ]);

    const lowStockProducts = inventories.filter(
      (i) =>
        i.product.trackInventory &&
        i.quantityOnHand - i.quantityReserved > 0 &&
        i.quantityOnHand - i.quantityReserved <= i.reorderLevel
    );
    const outOfStockProducts = inventories.filter(
      (i) => i.product.trackInventory && i.quantityOnHand - i.quantityReserved <= 0
    );

    // Group 7-day sales chart
    const dailyMap = new Map<string, { date: string; sales: number; orders: number }>();
    for (let d = 6; d >= 0; d--) {
      const dt = new Date(now.getTime() - d * 24 * 60 * 60 * 1000);
      const key = dt.toISOString().slice(0, 10);
      dailyMap.set(key, {
        date: dt.toLocaleDateString("en-IN", { day: "2-digit", month: "short" }),
        sales: 0,
        orders: 0,
      });
    }
    for (const o of recentOrders) {
      if (o.orderStatus === "CANCELLED" || o.orderStatus === "PAYMENT_FAILED") continue;
      const key = o.createdAt.toISOString().slice(0, 10);
      const bucket = dailyMap.get(key);
      if (bucket) {
        bucket.sales += Number(o.grandTotal);
        bucket.orders += 1;
      }
    }

    const flashPerformance = activeFlashSales.map((fs) => {
      const totalCap = fs.items.reduce((a, i) => a + i.maxQuantity, 0);
      const totalSold = fs.items.reduce((a, i) => a + i.soldQuantity, 0);
      const totalReserved = fs.items.reduce((a, i) => a + i.reservedQuantity, 0);
      return {
        id: fs.id,
        name: fs.name,
        endAt: fs.endAt,
        totalCap,
        totalSold,
        totalReserved,
        sellThroughPct: totalCap > 0 ? Math.round((totalSold / totalCap) * 100) : 0,
      };
    });

    return ok({
      kpis: {
        totalRevenue: Number(paidOrdersAgg._sum.grandTotal ?? 0),
        todaySales: Number(todayOrdersAgg._sum.grandTotal ?? 0),
        todayOrders: todayOrdersAgg._count,
        totalOrders,
        pendingOrders,
        completedOrders,
        totalProducts,
        lowStockCount: lowStockProducts.length,
        outOfStockCount: outOfStockProducts.length,
        registeredCustomers,
        activeMemberships,
        expiredMemberships,
        membershipRevenue: Number(membershipRevenueAgg._sum.amount ?? 0),
        whatsappEnquiriesNew,
        pendingManualPayments,
      },
      salesTrend: Array.from(dailyMap.values()),
      flashPerformance,
      lowStockAlerts: lowStockProducts.slice(0, 8).map((i) => ({
        productId: i.productId,
        productCode: i.product.productCode,
        name: i.product.name,
        available: Math.max(0, i.quantityOnHand - i.quantityReserved),
        reorderLevel: i.reorderLevel,
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
