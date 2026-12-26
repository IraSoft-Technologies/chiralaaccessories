# Chirala Accessories – Complete Dynamic E-Commerce Platform

Built by **IraSoft Technologies** for **Chirala Accessories** (Chirala, Andhra Pradesh, India).

Custom full-stack **Next.js (App Router) + TypeScript + Tailwind CSS + PostgreSQL + Prisma** platform featuring:
- Dual **Regular & Member** pricing visible everywhere (server-verified at checkout)
- **Flash Sales** linked to existing catalogue SKUs (no duplicate products) with live countdowns & atomic quantity limits
- **Atomic Inventory & Stock Reservations** (`Available = On Hand − Reserved`) with PostgreSQL `FOR UPDATE` row locking and CHECK constraints
- **Unified Order Management** (`WEBSITE`, `WHATSAPP`, `ADMIN`) with Razorpay, UPI, Manual UPI verification & COD
- **WhatsApp Ordering** (prefilled enquiries + Meta WhatsApp Business Cloud API 1:1 adapter)
- **Local Chirala Delivery & Shiprocket Courier** configurable adapters
- **Role-Based Admin Dashboard (`/admin`)** with 6 roles, 23 permissions, audit trail, reports & CSV export
- **OpenAPI 3.1 API Documentation** (`/api-docs` & `/api/v1/openapi.json`)
- **PWA** (safe static-only service worker) & **SEO** (`sitemap.xml`, `robots.txt`, Product JSON-LD)

## Quick Start (Local Development)

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables
cp .env.example .env
# Update DATABASE_URL to your PostgreSQL 15/16 instance

# 3. Generate Prisma Client, apply migration & seed sample data
npm run prisma:generate
npm run prisma:migrate:deploy
npm run prisma:seed

# 4. Run development server
npm run dev
```

Open `http://localhost:3000` (Storefront), `http://localhost:3000/admin` (Admin Console), and `http://localhost:3000/api-docs` (API Reference).

## Verification Commands
```bash
npm run typecheck
npm run lint
npm test
npm run build
```

## Documentation
- [SRS & Technical Architecture](docs/SRS_AND_ARCHITECTURE.md)
- [Production Deployment Guide](docs/DEPLOYMENT_GUIDE.md)
- [Admin User Guide](docs/ADMIN_USER_GUIDE.md)
- [Development Progress](docs/IMPLEMENTATION_PROGRESS.md)
