# Chirala Accessories – Admin User Guide

Welcome to the Chirala Accessories operations console (`/admin`).

## Signing In
1. Visit `/admin/login`.
2. Sign in with your assigned administrator email and password.
3. Initial Super Admin credentials are seeded via `.env` (`SEED_SUPER_ADMIN_EMAIL` / `SEED_SUPER_ADMIN_PASSWORD`). Rotate them immediately in production.

## Daily Workflow: Adding Products & Flash Drops
1. **Products → Add Product:** Assign a unique Product Code (e.g., `CA-HB-011`), SKU, Category, **MRP**, **Regular Price**, **Member Price**, Opening Stock, and upload JPEG/PNG/WebP images.
2. **Flash Sales:** Select an **existing** catalogue product (never create duplicate products), configure the Flash Price, Quantity Cap, and Start/End time window.
3. **Run Maintenance Jobs:** Campaigns scheduled for the future automatically become `ACTIVE` when their start time passes (every 5 minutes via cron or via the dashboard button).

## Handling Orders (Website, WhatsApp & Admin)
- All orders appear in one unified table under **Orders**, tagged with source `WEBSITE`, `WHATSAPP`, or `ADMIN`.
- **WhatsApp Enquiries:** Clicking "Order on WhatsApp" logs an enquiry under **WhatsApp** without deducting stock. Only after confirming availability and payment do you convert it to an order (which atomically reserves/deducts stock).
- **Local Delivery (Chirala):** Assign delivery staff and mark COD collected upon handover.
- **Nationwide Courier:** Click **Ship** to create a Shiprocket shipment (or mock label in dev) and generate an AWB tracking number.

## Verifying Manual UPI Payments & Memberships
- Open **Payments** to review `AWAITING_VERIFICATION` manual UPI UTRs. Approving confirms the order and converts reserved stock into sold stock atomically.
- Open **Memberships** to approve pending membership payments, extend validity (`+30d`), suspend, or cancel memberships.

## Inventory & Reports
- Never overwrite stock history. Use **Inventory → Apply Stock Adjustment** (`PURCHASE_IN`, `ADJUSTMENT_IN`, `ADJUSTMENT_OUT`, `DAMAGE_OUT`, `RETURN_RESTORE`) with a reason.
- Formula: **Available Stock = Quantity on Hand − Quantity Reserved**.
- Export formula-safe CSV reports anytime from **Reports**.
