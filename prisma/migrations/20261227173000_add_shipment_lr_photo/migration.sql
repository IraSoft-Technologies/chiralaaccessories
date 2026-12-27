-- Support LR / parcel receipt photo URL for flexible manual courier dispatches
ALTER TABLE "shipments"
  ADD COLUMN IF NOT EXISTS "lr_photo_url" VARCHAR(600);
