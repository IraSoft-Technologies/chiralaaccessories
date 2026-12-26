# Chirala Accessories – Development Progress

**Project Owner:** Chirala Accessories  
**Development Organization:** IraSoft Technologies  
**Stack:** Next.js (App Router) + TypeScript + Tailwind CSS + Node.js + PostgreSQL + Prisma  
**Architecture:** Modular Monolith, REST APIs (`/api/v1`), Progressive Web App (PWA)

## Phase Checklist

- [x] **Environment Inspection:** Node.js v24.15.0, npm 12.0.1, Git 2.55 detected. PostgreSQL & Docker are not yet installed locally; offline migration SQL generated with integrity CHECK constraints.
- [x] **Phase 1 – Foundation:** Next.js config, `.env.example`, `.gitignore`, `prisma/schema.prisma` (45+ normalized PostgreSQL models with UUID PKs, Decimal money, UTC timestamptz, FK indexes), `prisma/migrations/20261226000000_init/migration.sql`, `prisma/seed.ts`, core libs & UI primitives.
- [x] **Phase 2 – Customer Website:** Homepage, header/search, dynamic categories, catalogue filters/sort, product detail page (MRP/Regular/Member/Flash prices), WhatsApp enquiry button, wishlist, policies, custom studio product/banner photography (`public/images/`).
- [x] **Phase 3 – Admin Dashboard:** `/admin/login`, RBAC shell, KPI dashboard + 7-day Recharts bar chart, products CRUD + validated image upload, inventory & ledger, categories, customers, users/roles, settings, audit logs.
- [x] **Phase 4 – Membership System:** Dynamic plans & benefits, Regular vs Paid comparison, purchase flow (Razorpay/Manual UPI), admin approve/extend/suspend/cancel, status history, auto-expiry job, pricing engine.
- [x] **Phase 5 – Cart, Checkout & Orders:** Persistent DB cart, server-side pricing validation, coupons, shipping quote calculator, atomic checkout with sorted `FOR UPDATE` stock reservation, order history, cancellation release, unified `WEBSITE`/`WHATSAPP`/`ADMIN` orders, WhatsApp enquiry -> order conversion, returns & refunds.
- [x] **Phase 6 – Flash Sales:** Campaign management linking existing catalogue SKUs (no duplication), scheduling, auto-activate/expire jobs, countdown timers, atomic quantity limits, sold-out states.
- [x] **Phase 7 – Payments & Delivery:** Razorpay order/HMAC signature verification, idempotent webhook processing, Direct Manual UPI verification, COD, local Chirala delivery assignment/COD collection, configurable Shiprocket adapter.
- [x] **Phase 8 – Notifications & WhatsApp:** Configurable Meta WhatsApp Cloud API 1:1 adapter, SMS OTP adapter, email adapter, notification templates, opt-in consent guards, delivery logs.
- [x] **Phase 9 – Testing, Security, SEO, PWA & Deployment:** Vitest automated tests, OpenAPI 3.1 spec + `/api-docs` explorer, SEO (`sitemap.xml`, `robots.txt`, Product JSON-LD), safe PWA manifest/service worker/offline fallback, Dockerfile + `docker-compose.yml` + Nginx + SSL + PostgreSQL backup script, Deployment/Admin/SRS guides.

## Pending Live Infrastructure Connection (Requires User Credentials)
- Connect a PostgreSQL 15/16 instance via `DATABASE_URL` and run `npm run prisma:migrate:deploy && npm run prisma:seed`.
- Configure live credentials for Razorpay, Meta WhatsApp Cloud API, SMS OTP (`MSG91`/`Fast2SMS`), Shiprocket, and Cloudinary/S3 in `.env`.
- Run live E2E browser/DB concurrency verification against connected PostgreSQL before production launch.
