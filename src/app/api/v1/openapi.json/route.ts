import { NextResponse } from "next/server";
import { getEnv } from "@/lib/env";

export async function GET() {
  const baseUrl = getEnv().NEXT_PUBLIC_APP_URL;

  const spec = {
    openapi: "3.1.0",
    info: {
      title: "Chirala Accessories E-Commerce API",
      version: "1.0.0",
      description:
        "REST API for Chirala Accessories – dynamic catalogue, dual regular/member pricing, flash sales, atomic stock reservations, checkout, Razorpay/UPI/COD payments, WhatsApp enquiry conversion, delivery, and admin management. Developed by IraSoft Technologies.",
      contact: {
        name: "Mithil / Chirala Accessories (IraSoft Technologies)",
        email: "valivetimithil@gmail.com",
      },
    },
    servers: [{ url: `${baseUrl}/api/v1`, description: "Application API v1" }],
    tags: [
      { name: "Health" },
      { name: "Authentication" },
      { name: "Catalogue" },
      { name: "Membership" },
      { name: "Flash Sales" },
      { name: "Cart & Checkout" },
      { name: "Orders & Payments" },
      { name: "WhatsApp" },
      { name: "Admin" },
    ],
    paths: {
      "/health": {
        get: {
          tags: ["Health"],
          summary: "Check API, database connectivity, and active integration adapters",
          responses: { "200": { description: "Service status envelope" } },
        },
      },
      "/auth/send-otp": {
        post: {
          tags: ["Authentication"],
          summary: "Send rate-limited 6-digit OTP to customer email address (Gmail/SMTP)",
          responses: { "200": { description: "OTP queued/sent" }, "429": { description: "Cooldown or rate limited" } },
        },
      },
      "/auth/verify-otp": {
        post: {
          tags: ["Authentication"],
          summary: "Verify OTP, create/login customer, merge guest cart, set HttpOnly session cookie",
          responses: { "200": { description: "Authenticated customer" }, "400": { description: "Invalid/expired OTP" } },
        },
      },
      "/auth/me": {
        get: { tags: ["Authentication"], summary: "Get current signed-in customer and active membership" },
        patch: { tags: ["Authentication"], summary: "Update customer profile & marketing consent" },
      },
      "/products": {
        get: {
          tags: ["Catalogue"],
          summary: "List published products with search (name/code/SKU), category, price, stock & sort filters",
          parameters: [
            { name: "q", in: "query", schema: { type: "string" } },
            { name: "category", in: "query", schema: { type: "string" } },
            { name: "minPrice", in: "query", schema: { type: "number" } },
            { name: "maxPrice", in: "query", schema: { type: "number" } },
            { name: "inStock", in: "query", schema: { type: "boolean" } },
            { name: "sort", in: "query", schema: { type: "string", enum: ["newest", "price_asc", "price_desc", "popular"] } },
            { name: "page", in: "query", schema: { type: "integer" } },
            { name: "limit", in: "query", schema: { type: "integer" } },
          ],
        },
      },
      "/products/{slug}": {
        get: {
          tags: ["Catalogue"],
          summary: "Fetch single product details, dual regular/member pricing, flash sale status & related items",
        },
      },
      "/categories": {
        get: { tags: ["Catalogue"], summary: "Fetch active categories & hierarchy" },
      },
      "/flash-sales": {
        get: { tags: ["Flash Sales"], summary: "Fetch active and scheduled flash sale campaigns" },
      },
      "/membership-plans": {
        get: { tags: ["Membership"], summary: "Fetch active membership plans and benefits" },
      },
      "/memberships": {
        get: { tags: ["Membership"], summary: "Fetch authenticated customer membership history" },
        post: { tags: ["Membership"], summary: "Initiate membership purchase (Razorpay or manual UPI)" },
      },
      "/cart": {
        get: { tags: ["Cart & Checkout"], summary: "Fetch cart with server-recalculated pricing & coupons" },
      },
      "/cart/items": {
        post: { tags: ["Cart & Checkout"], summary: "Add item to cart (validates stock, does NOT reserve)" },
        patch: { tags: ["Cart & Checkout"], summary: "Update cart item quantity" },
        delete: { tags: ["Cart & Checkout"], summary: "Remove cart item by itemId" },
      },
      "/cart/coupon": {
        post: { tags: ["Cart & Checkout"], summary: "Apply or clear coupon code" },
      },
      "/shipping/quote": {
        post: { tags: ["Cart & Checkout"], summary: "Calculate Chirala local or nationwide courier shipping fee" },
      },
      "/checkout": {
        post: {
          tags: ["Cart & Checkout"],
          summary: "Atomically create order, validate prices server-side, reserve inventory & flash-sale caps with FOR UPDATE locks",
        },
      },
      "/orders": {
        get: { tags: ["Orders & Payments"], summary: "List authenticated customer orders" },
      },
      "/orders/{id}": {
        get: { tags: ["Orders & Payments"], summary: "Get order details & tracking" },
        post: { tags: ["Orders & Payments"], summary: "Request eligible cancellation & release stock" },
      },
      "/payments/verify": {
        post: { tags: ["Orders & Payments"], summary: "Verify Razorpay HMAC-SHA256 signature & confirm order" },
      },
      "/payments/webhook": {
        post: { tags: ["Orders & Payments"], summary: "Idempotent Razorpay webhook endpoint" },
      },
      "/whatsapp/enquiries": {
        post: { tags: ["WhatsApp"], summary: "Log WhatsApp enquiry & return wa.me link (never deducts stock)" },
      },
      "/whatsapp/webhook": {
        get: { tags: ["WhatsApp"], summary: "Meta WhatsApp Cloud API verification challenge" },
        post: { tags: ["WhatsApp"], summary: "Receive inbound WhatsApp Cloud API messages" },
      },
      "/admin/auth/login": {
        post: { tags: ["Admin"], summary: "Sign in to admin dashboard (scrypt password verification + HttpOnly strict cookie)" },
      },
      "/admin/dashboard": {
        get: { tags: ["Admin"], summary: "Fetch KPIs, 7-day sales trend, low-stock alerts & flash-sale performance" },
      },
      "/admin/products": {
        get: { tags: ["Admin"], summary: "List all products including drafts & archived" },
        post: { tags: ["Admin"], summary: "Create product with opening inventory & price history" },
      },
      "/admin/products/{id}": {
        get: { tags: ["Admin"], summary: "Get product + price history" },
        patch: { tags: ["Admin"], summary: "Update product & log price changes" },
        delete: { tags: ["Admin"], summary: "Soft archive product preserving historical order integrity" },
      },
      "/admin/inventory": {
        get: { tags: ["Admin"], summary: "View inventory levels, low-stock & out-of-stock alerts" },
        post: { tags: ["Admin"], summary: "Record atomic stock adjustment with StockMovement audit entry" },
      },
      "/admin/flash-sales": {
        get: { tags: ["Admin"], summary: "List flash sale campaigns" },
        post: { tags: ["Admin"], summary: "Create flash sale linked to existing catalogue products" },
      },
      "/admin/orders": {
        get: { tags: ["Admin"], summary: "Unified orders list (WEBSITE, WHATSAPP, ADMIN)" },
        post: { tags: ["Admin"], summary: "Create manual admin order" },
      },
      "/admin/orders/{id}": {
        get: { tags: ["Admin"], summary: "Full order inspection" },
        patch: { tags: ["Admin"], summary: "Transition status, create courier shipment, or assign local delivery" },
      },
      "/admin/whatsapp": {
        get: { tags: ["Admin"], summary: "View WhatsApp enquiries & Cloud API message logs" },
        post: { tags: ["Admin"], summary: "Convert WhatsApp enquiry into confirmed order & reserve stock" },
      },
      "/admin/reports": {
        get: { tags: ["Admin"], summary: "Sales, inventory, or membership reports (JSON or safe CSV export)" },
      },
      "/admin/jobs/tick": {
        post: { tags: ["Admin"], summary: "Trigger scheduled jobs (flash sale lifecycle, expired reservations, membership expiry)" },
      },
    },
  };

  return NextResponse.json(spec, {
    headers: { "Cache-Control": "public, max-age=300" },
  });
}
