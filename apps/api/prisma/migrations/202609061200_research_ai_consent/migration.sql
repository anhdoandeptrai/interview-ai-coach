ALTER TABLE "user_settings"
ADD COLUMN "research_data_consent" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "research_consent_version" TEXT,
ADD COLUMN "research_consented_at" TIMESTAMP(3);
