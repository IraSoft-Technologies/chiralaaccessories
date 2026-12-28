-- Per-product payment mode: admin controls whether a product is eligible for COD or Prepaid only
ALTER TABLE "products"
  ADD COLUMN IF NOT EXISTS "cod_eligible" BOOLEAN NOT NULL DEFAULT true;
