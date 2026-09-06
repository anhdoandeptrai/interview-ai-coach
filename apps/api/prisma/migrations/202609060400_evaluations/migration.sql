CREATE TYPE "EvaluationStatus" AS ENUM ('QUEUED', 'RUNNING', 'SUCCEEDED', 'FAILED');

ALTER TABLE "ai_runs" ADD COLUMN "practice_session_id" UUID;
CREATE INDEX "ai_runs_practice_session_id_status_idx" ON "ai_runs"("practice_session_id", "status");
ALTER TABLE "ai_runs" ADD CONSTRAINT "ai_runs_practice_session_id_fkey" FOREIGN KEY ("practice_session_id") REFERENCES "practice_sessions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "practice_evaluations" (
    "id" UUID NOT NULL,
    "owner_id" UUID NOT NULL,
    "session_id" UUID NOT NULL,
    "status" "EvaluationStatus" NOT NULL DEFAULT 'QUEUED',
    "score" INTEGER,
    "feedback" JSONB,
    "error_code" TEXT,
    "completed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "practice_evaluations_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "practice_evaluations_session_id_key" ON "practice_evaluations"("session_id");
CREATE INDEX "practice_evaluations_owner_id_created_at_idx" ON "practice_evaluations"("owner_id", "created_at");
CREATE INDEX "practice_evaluations_status_created_at_idx" ON "practice_evaluations"("status", "created_at");
ALTER TABLE "practice_evaluations" ADD CONSTRAINT "practice_evaluations_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "practice_evaluations" ADD CONSTRAINT "practice_evaluations_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "practice_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
