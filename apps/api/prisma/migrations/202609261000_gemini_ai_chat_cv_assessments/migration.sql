CREATE TYPE "CvAssessmentStatus" AS ENUM ('QUEUED', 'RUNNING', 'SUCCEEDED', 'FAILED');
CREATE TYPE "PracticeChatTurnStatus" AS ENUM ('PROCESSING', 'SUCCEEDED', 'FAILED');

ALTER TABLE "user_settings"
ADD COLUMN "gemini_text_consent" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "gemini_text_consent_version" TEXT,
ADD COLUMN "gemini_text_consented_at" TIMESTAMP(3),
ADD COLUMN "facial_scoring_consent" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "facial_scoring_consent_version" TEXT,
ADD COLUMN "facial_scoring_consented_at" TIMESTAMP(3);

CREATE TABLE "cv_match_assessments" (
    "id" UUID NOT NULL,
    "owner_id" UUID NOT NULL,
    "document_id" UUID NOT NULL,
    "opportunity_id" UUID NOT NULL,
    "assessment_version" TEXT NOT NULL,
    "status" "CvAssessmentStatus" NOT NULL DEFAULT 'QUEUED',
    "score" DOUBLE PRECISION,
    "score_breakdown" JSONB,
    "matched_required_skills" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "missing_required_skills" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "matched_preferred_skills" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "evidence" JSONB,
    "provider" TEXT NOT NULL DEFAULT 'local-v1',
    "model" TEXT,
    "prompt_version" TEXT,
    "input_tokens" INTEGER,
    "output_tokens" INTEGER,
    "latency_ms" INTEGER,
    "error_code" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "cv_match_assessments_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "cv_match_assessments_document_id_opportunity_id_assessment_version_key"
ON "cv_match_assessments"("document_id", "opportunity_id", "assessment_version");
CREATE INDEX "cv_match_assessments_owner_id_status_updated_at_idx"
ON "cv_match_assessments"("owner_id", "status", "updated_at");
CREATE INDEX "cv_match_assessments_opportunity_id_updated_at_idx"
ON "cv_match_assessments"("opportunity_id", "updated_at");
ALTER TABLE "cv_match_assessments" ADD CONSTRAINT "cv_match_assessments_owner_id_fkey"
FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "cv_match_assessments" ADD CONSTRAINT "cv_match_assessments_document_id_fkey"
FOREIGN KEY ("document_id") REFERENCES "documents"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "cv_match_assessments" ADD CONSTRAINT "cv_match_assessments_opportunity_id_fkey"
FOREIGN KEY ("opportunity_id") REFERENCES "opportunities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "practice_chat_threads" (
    "id" UUID NOT NULL,
    "owner_id" UUID NOT NULL,
    "session_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "practice_chat_threads_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "practice_chat_threads_session_id_key" ON "practice_chat_threads"("session_id");
CREATE INDEX "practice_chat_threads_owner_id_updated_at_idx" ON "practice_chat_threads"("owner_id", "updated_at");
ALTER TABLE "practice_chat_threads" ADD CONSTRAINT "practice_chat_threads_owner_id_fkey"
FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "practice_chat_threads" ADD CONSTRAINT "practice_chat_threads_session_id_fkey"
FOREIGN KEY ("session_id") REFERENCES "practice_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "practice_chat_turns" (
    "id" UUID NOT NULL,
    "thread_id" UUID NOT NULL,
    "idempotency_key" TEXT NOT NULL,
    "user_message" TEXT NOT NULL,
    "assistant_message" TEXT,
    "status" "PracticeChatTurnStatus" NOT NULL DEFAULT 'PROCESSING',
    "provider" TEXT NOT NULL DEFAULT 'local-v1',
    "model" TEXT,
    "prompt_version" TEXT,
    "input_tokens" INTEGER,
    "output_tokens" INTEGER,
    "latency_ms" INTEGER,
    "error_code" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "practice_chat_turns_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "practice_chat_turns_thread_id_idempotency_key_key"
ON "practice_chat_turns"("thread_id", "idempotency_key");
CREATE INDEX "practice_chat_turns_thread_id_created_at_idx"
ON "practice_chat_turns"("thread_id", "created_at");
ALTER TABLE "practice_chat_turns" ADD CONSTRAINT "practice_chat_turns_thread_id_fkey"
FOREIGN KEY ("thread_id") REFERENCES "practice_chat_threads"("id") ON DELETE CASCADE ON UPDATE CASCADE;
