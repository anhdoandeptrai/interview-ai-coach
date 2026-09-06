CREATE TYPE "AiRunStatus" AS ENUM ('QUEUED', 'RUNNING', 'SUCCEEDED', 'FAILED');

CREATE TABLE "ai_runs" (
    "id" UUID NOT NULL,
    "owner_id" UUID NOT NULL,
    "question_set_id" UUID,
    "job_name" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "model" TEXT,
    "prompt_version" TEXT,
    "status" "AiRunStatus" NOT NULL DEFAULT 'QUEUED',
    "input_tokens" INTEGER,
    "output_tokens" INTEGER,
    "latency_ms" INTEGER,
    "estimated_cost_micros" INTEGER,
    "error_code" TEXT,
    "started_at" TIMESTAMP(3),
    "completed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ai_runs_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ai_runs_owner_id_created_at_idx" ON "ai_runs"("owner_id", "created_at");
CREATE INDEX "ai_runs_question_set_id_status_idx" ON "ai_runs"("question_set_id", "status");
ALTER TABLE "ai_runs" ADD CONSTRAINT "ai_runs_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ai_runs" ADD CONSTRAINT "ai_runs_question_set_id_fkey" FOREIGN KEY ("question_set_id") REFERENCES "question_sets"("id") ON DELETE SET NULL ON UPDATE CASCADE;
