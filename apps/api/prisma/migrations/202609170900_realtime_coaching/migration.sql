-- Realtime coaching stores only aggregate on-device metrics; raw media is not
-- required by the V1 practice flow.
CREATE TYPE "CoachingStatus" AS ENUM ('PENDING', 'READY', 'INSUFFICIENT_DATA', 'FAILED');

ALTER TABLE "documents"
ADD COLUMN "extracted_pages" JSONB;

ALTER TABLE "questions"
ADD COLUMN "source_page" INTEGER,
ADD COLUMN "source_section" TEXT;

ALTER TABLE "practice_sessions"
ADD COLUMN "coaching_summary" JSONB,
ADD COLUMN "coaching_status" "CoachingStatus" NOT NULL DEFAULT 'PENDING',
ADD COLUMN "feature_set_version" TEXT,
ADD COLUMN "device_model_version" TEXT,
ADD COLUMN "coaching_idempotency_key" TEXT;

CREATE UNIQUE INDEX "practice_sessions_coaching_idempotency_key_key"
ON "practice_sessions"("coaching_idempotency_key");
