# Chirala Accessories – SRS & Technical Architecture

**Version:** 1.0  
**Client:** Chirala Accessories (Chirala, Andhra Pradesh)  
**Engineering Team:** IraSoft Technologies

## Architecture Overview
Modular monolith built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **PostgreSQL**, and **Prisma ORM**.

- **Customer Storefront (`/`, `/products`, `/products/[slug]`, `/flash-sales`, `/membership`, `/cart`, `/checkout`, `/login`, `/account`)**
- **Admin Dashboard (`/admin/*`)** protected by revocable DB-backed HttpOnly strict session cookies and granular RBAC (6 roles, 23 permissions).
- **REST API (`/api/v1/*`)** documented via OpenAPI 3.1 (`/api/v1/openapi.json` & `/api-docs`).
- **Central Services (`src/services/`)**: `pricing`, `inventory`, `order`, `payment`, `membership`, `shipping`, `notification`, `audit`, `jobs`.
- **Pluggable External Adapters (`src/integrations/`)**: Razorpay, Meta WhatsApp Cloud API, Shiprocket, SMS OTP (`MSG91`/`Fast2SMS`), Storage (`local`/`Cloudinary`/S3), Email. Every unconfigured adapter clearly uses a `mock` development mode and never fabricates live external charges or messages.

## Critical Data Integrity Guarantees
1. **UUID Primary Keys & UTC `timestamptz`**, displayed in IST (`Asia/Kolkata`).
2. **Exact `NUMERIC(12,2)` Money Columns** — zero floating-point storage.
3. **Historical Price Snapshots** inside `order_items` (`product_name_snapshot`, `sku_snapshot`, `mrp_snapshot`, `regular_price_snapshot`, `member_price_snapshot`, `unit_price`, `price_type`).
4. **Atomic Overselling Prevention:** PostgreSQL transactions use `SELECT ... FOR UPDATE` with deterministic sorted lock ordering (`productId:variantId`) to avoid deadlocks, plus DB-level `CHECK` constraints (`quantity_reserved <= quantity_on_hand`, `reserved_quantity + sold_quantity <= max_quantity`).
5. **Idempotent Payment Webhooks:** Unique `(provider, external_event_id)` prevents duplicate processing or double stock deduction.
6. **WhatsApp Policy Compliance:** Prefilled `wa.me` links create enquiries (zero stock deduction). Automated messages use the official Meta WhatsApp Business Cloud API for 1:1 conversations/templates only, respecting explicit marketing opt-in consent.
7. **New Registrations Only:** Per project requirement, existing WhatsApp group members are NOT auto-imported at launch.
