# Chirala Accessories – Production Deployment Guide

**Prepared by:** IraSoft Technologies  
**Target Environment:** Ubuntu 22.04 / 24.04 LTS Linux VPS (2–4 vCPU, 4–8 GB RAM) + Docker + Nginx + Let's Encrypt SSL

## 1. Prerequisites
- Domain DNS `A` records pointing `srichiralaaccessories.in` and `www.srichiralaaccessories.in` to your VPS IP.
- Docker Engine & Docker Compose plugin installed.
- Firewall (`ufw`) allowing only ports `22`, `80`, and `443`.

## 2. Environment Setup
```bash
cp .env.example .env
```
Generate strong secrets (64 hex chars each):
```bash
openssl rand -hex 32
```
Populate `.env`:
- `NODE_ENV="production"`
- `COOKIE_SECURE="true"`
- `NEXT_PUBLIC_APP_URL="https://srichiralaaccessories.in"`
- `DATABASE_URL` pointing to PostgreSQL
- `SESSION_SECRET`, `CSRF_SECRET`, `OTP_HASH_SECRET`, `CRON_SECRET`
- `SEED_SUPER_ADMIN_EMAIL` & strong `SEED_SUPER_ADMIN_PASSWORD`
- Real production credentials for Razorpay, Meta WhatsApp Cloud API, SMS OTP (`MSG91`/`Fast2SMS`), Shiprocket, and Cloudinary/S3 when ready.

## 3. Start Containers & Run Migrations
```bash
docker compose up -d --build
docker compose exec web npx prisma migrate deploy
docker compose exec web npx tsx prisma/seed.ts
```

## 4. SSL Certificate (Let's Encrypt)
```bash
sudo apt install -y certbot
sudo certbot certonly --webroot -w /var/www/certbot -d srichiralaaccessories.in -d www.srichiralaaccessories.in
docker compose restart nginx
```

## 5. Cron Jobs (Maintenance & Daily Backups)
Run `crontab -e`:
```cron
# Every 5 minutes: activate/expire flash sales, release expired stock reservations, expire memberships
*/5 * * * * curl -fsS -X POST -H "Authorization: Bearer YOUR_CRON_SECRET" https://srichiralaaccessories.in/api/v1/admin/jobs/tick >/dev/null

# Daily 2:00 AM UTC PostgreSQL backup (14-day retention)
0 2 * * * /opt/chirala/deploy/scripts/backup-postgres.sh >> /var/log/chirala-backup.log 2>&1
```

## 6. Legal & Go-Live Checklist
- Rotate the initial Super Admin password immediately after first login.
- Verify Razorpay live webhook URL: `https://srichiralaaccessories.in/api/v1/payments/webhook`.
- Verify Meta WhatsApp webhook URL: `https://srichiralaaccessories.in/api/v1/whatsapp/webhook`.
- Verify FSSAI registration and batch labelling requirements before selling ghee/food products publicly.
- Test backup restore (`gunzip -c backup.sql.gz | psql "$DATABASE_URL"`).
