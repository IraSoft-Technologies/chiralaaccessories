-- Enterprise Admin Panel Enhancements:
-- 1) Customer Flash Sale email subscription + immutable consent log
-- 2) Courier companies master directory + FK on shipments
-- 3) Category-specific coupons & promotions (+ promotion image)

ALTER TABLE "customers"
  ADD COLUMN IF NOT EXISTS "flash_sale_email_opt_in" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "unsubscribed_at" TIMESTAMPTZ(3),
  ADD COLUMN IF NOT EXISTS "subscription_notes" VARCHAR(300);

CREATE INDEX IF NOT EXISTS "customers_flash_sale_email_opt_in_status_idx"
  ON "customers"("flash_sale_email_opt_in", "status");

CREATE TABLE IF NOT EXISTS "customer_subscription_logs" (
  "id" UUID NOT NULL,
  "customer_id" UUID NOT NULL,
  "channel" VARCHAR(40) NOT NULL,
  "previous_state" BOOLEAN NOT NULL,
  "new_state" BOOLEAN NOT NULL,
  "source" VARCHAR(50) NOT NULL,
  "reason" VARCHAR(300),
  "changed_by_admin_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "customer_subscription_logs_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "customer_subscription_logs_customer_id_fkey"
    FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "customer_subscription_logs_changed_by_admin_id_fkey"
    FOREIGN KEY ("changed_by_admin_id") REFERENCES "admin_users"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "customer_subscription_logs_customer_id_created_at_idx"
  ON "customer_subscription_logs"("customer_id", "created_at");
CREATE INDEX IF NOT EXISTS "customer_subscription_logs_changed_by_admin_id_idx"
  ON "customer_subscription_logs"("changed_by_admin_id");

CREATE TABLE IF NOT EXISTS "courier_companies" (
  "id" UUID NOT NULL,
  "code" VARCHAR(40) NOT NULL,
  "name" VARCHAR(120) NOT NULL,
  "contact_person" VARCHAR(120),
  "phone" VARCHAR(20),
  "email" VARCHAR(180),
  "website_url" VARCHAR(500),
  "tracking_url_template" VARCHAR(500),
  "base_rate" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "free_above_amount" DECIMAL(12,2),
  "estimated_days_min" INTEGER NOT NULL DEFAULT 2,
  "estimated_days_max" INTEGER NOT NULL DEFAULT 5,
  "cod_available" BOOLEAN NOT NULL DEFAULT true,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "notes" VARCHAR(400),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "courier_companies_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "courier_companies_code_key"
  ON "courier_companies"("code");
CREATE INDEX IF NOT EXISTS "courier_companies_is_active_name_idx"
  ON "courier_companies"("is_active", "name");

ALTER TABLE "shipments"
  ADD COLUMN IF NOT EXISTS "courier_company_id" UUID;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'shipments_courier_company_id_fkey'
  ) THEN
    ALTER TABLE "shipments"
      ADD CONSTRAINT "shipments_courier_company_id_fkey"
      FOREIGN KEY ("courier_company_id") REFERENCES "courier_companies"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "shipments_courier_company_id_idx"
  ON "shipments"("courier_company_id");

ALTER TABLE "coupons"
  ADD COLUMN IF NOT EXISTS "category_id" UUID;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'coupons_category_id_fkey'
  ) THEN
    ALTER TABLE "coupons"
      ADD CONSTRAINT "coupons_category_id_fkey"
      FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "coupons_category_id_idx"
  ON "coupons"("category_id");

ALTER TABLE "promotions"
  ADD COLUMN IF NOT EXISTS "category_id" UUID,
  ADD COLUMN IF NOT EXISTS "image_url" VARCHAR(500);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'promotions_category_id_fkey'
  ) THEN
    ALTER TABLE "promotions"
      ADD CONSTRAINT "promotions_category_id_fkey"
      FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "promotions_category_id_idx"
  ON "promotions"("category_id");
