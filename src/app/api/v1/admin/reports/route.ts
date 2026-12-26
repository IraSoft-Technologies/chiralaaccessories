import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/constants";
import { ok, handleApiError } from "@/lib/api-response";
import { toCsv } from "@/lib/csv";

export async function GET(req: Request) {
  try {
    await requireAdmin(PERMISSIONS.REPORTS_VIEW);
    const sp = new URL(req.url).searchParams;
    const type = sp.get("type") || "sales";
    const format = sp.get("format") || "json";

    if (type === "inventory") {
      const rows = await prisma.inventory.findMany({
        include: { product: { select: { productCode: true, name: true, regularPrice: true, memberPrice: true } } },
        orderBy: { updatedAt: "desc" },
      });
      const data = rows.map((r) => ({
        productCode: r.product.productCode,
        name: r.product.name,
        onHand: r.quantityOnHand,
        reserved: r.quantityReserved,
        available: Math.max(0, r.quantityOnHand - r.quantityReserved),
        reorderLevel: r.reorderLevel,
        regularPrice: Number(r.product.regularPrice),
        memberPrice: Number(r.product.memberPrice),
      }));
      if (format === "csv") {
        const csv = toCsv(data, [
          { key: "productCode", header: "Product Code" },
          { key: "name", header: "Product Name" },
          { key: "onHand", header: "On Hand" },
          { key: "reserved", header: "Reserved" },
          { key: "available", header: "Available" },
          { key: "reorderLevel", header: "Reorder Level" },
          { key: "regularPrice", header: "Regular Price (INR)" },
          { key: "memberPrice", header: "Member Price (INR)" },
        ]);
        return new NextResponse(csv, {
          headers: {
            "Content-Type": "text/csv; charset=utf-8",
            "Content-Disposition": 'attachment; filename="chirala-inventory-report.csv"',
          },
        });
      }
      return ok({ type: "inventory", rows: data });
    }

    if (type === "memberships") {
      const rows = await prisma.membership.findMany({
        include: {
          customer: { select: { fullName: true, mobileNumber: true } },
          plan: { select: { name: true } },
        },
        orderBy: { createdAt: "desc" },
      });
      const data = rows.map((m) => ({
        membershipNumber: m.membershipNumber,
        customerName: m.customer.fullName,
        mobileNumber: m.customer.mobileNumber,
        planName: m.plan.name,
        status: m.status,
        paymentStatus: m.paymentStatus,
        fee: Number(m.feeSnapshot),
        endDate: m.endDate?.toISOString().slice(0, 10) || "",
      }));
      if (format === "csv") {
        const csv = toCsv(data, [
          { key: "membershipNumber", header: "Membership #" },
          { key: "customerName", header: "Customer" },
          { key: "mobileNumber", header: "Mobile" },
          { key: "planName", header: "Plan" },
          { key: "status", header: "Status" },
          { key: "paymentStatus", header: "Payment Status" },
          { key: "fee", header: "Fee (INR)" },
          { key: "endDate", header: "Expiry Date" },
        ]);
        return new NextResponse(csv, {
          headers: {
            "Content-Type": "text/csv; charset=utf-8",
            "Content-Disposition": 'attachment; filename="chirala-membership-report.csv"',
          },
        });
      }
      return ok({ type: "memberships", rows: data });
    }

    // Default: sales report
    const orders = await prisma.order.findMany({
      include: { customer: { select: { fullName: true, mobileNumber: true } } },
      orderBy: { createdAt: "desc" },
      take: 500,
    });
    const data = orders.map((o) => ({
      orderNumber: o.orderNumber,
      source: o.source,
      customerName: o.customer.fullName,
      mobileNumber: o.customer.mobileNumber,
      orderStatus: o.orderStatus,
      paymentMethod: o.paymentMethod,
      paymentStatus: o.paymentStatus,
      subtotal: Number(o.subtotal),
      couponDiscount: Number(o.couponDiscount),
      shippingCharge: Number(o.shippingCharge),
      grandTotal: Number(o.grandTotal),
      createdAt: o.createdAt.toISOString(),
    }));

    if (format === "csv") {
      const csv = toCsv(data, [
        { key: "orderNumber", header: "Order #" },
        { key: "source", header: "Source" },
        { key: "customerName", header: "Customer" },
        { key: "mobileNumber", header: "Mobile" },
        { key: "orderStatus", header: "Order Status" },
        { key: "paymentMethod", header: "Payment Method" },
        { key: "paymentStatus", header: "Payment Status" },
        { key: "subtotal", header: "Subtotal (INR)" },
        { key: "couponDiscount", header: "Coupon Discount (INR)" },
        { key: "shippingCharge", header: "Shipping (INR)" },
        { key: "grandTotal", header: "Grand Total (INR)" },
        { key: "createdAt", header: "Created At (UTC)" },
      ]);
      return new NextResponse(csv, {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="chirala-sales-report.csv"',
        },
      });
    }

    const totalRevenue = data
      .filter((o) => o.paymentStatus === "PAID")
      .reduce((a, b) => a + b.grandTotal, 0);
    return ok({ type: "sales", summary: { orderCount: data.length, totalRevenue }, rows: data });
  } catch (err) {
    return handleApiError(err);
  }
}
