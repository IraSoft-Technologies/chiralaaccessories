-- Allow Email (Gmail) OTP login without requiring mobile SMS OTP
ALTER TABLE "customers" ALTER COLUMN "mobile_number" DROP NOT NULL;

ALTER TABLE "otp_verifications"
  ALTER COLUMN "mobile_number" DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS "email" VARCHAR(180);

CREATE INDEX IF NOT EXISTS "otp_verifications_email_purpose_created_at_idx"
  ON "otp_verifications"("email", "purpose", "created_at");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'otp_verifications_target_chk'
  ) THEN
    ALTER TABLE "otp_verifications"
      ADD CONSTRAINT "otp_verifications_target_chk"
      CHECK ("email" IS NOT NULL OR "mobile_number" IS NOT NULL);
  END IF;
END $$;
