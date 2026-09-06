ALTER TABLE "user_settings"
  ADD COLUMN "public_email" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "public_bio" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "public_cv" BOOLEAN NOT NULL DEFAULT true;
