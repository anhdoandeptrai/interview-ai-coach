CREATE TYPE "QuestionSetStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');
CREATE TYPE "QuestionDifficulty" AS ENUM ('EASY', 'MEDIUM', 'HARD');
CREATE TYPE "PracticeSessionStatus" AS ENUM ('IN_PROGRESS', 'COMPLETED', 'CANCELLED');

CREATE TABLE "question_sets" (
    "id" UUID NOT NULL,
    "owner_id" UUID NOT NULL,
    "document_id" UUID,
    "title" TEXT NOT NULL,
    "status" "QuestionSetStatus" NOT NULL DEFAULT 'DRAFT',
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "question_sets_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "questions" (
    "id" UUID NOT NULL,
    "question_set_id" UUID NOT NULL,
    "prompt" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "difficulty" "QuestionDifficulty" NOT NULL DEFAULT 'MEDIUM',
    "order" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "questions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "practice_sessions" (
    "id" UUID NOT NULL,
    "owner_id" UUID NOT NULL,
    "question_set_id" UUID NOT NULL,
    "status" "PracticeSessionStatus" NOT NULL DEFAULT 'IN_PROGRESS',
    "current_question_order" INTEGER NOT NULL DEFAULT 0,
    "started_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "practice_sessions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "session_answers" (
    "id" UUID NOT NULL,
    "session_id" UUID NOT NULL,
    "question_id" UUID NOT NULL,
    "response" TEXT NOT NULL,
    "revision" INTEGER NOT NULL DEFAULT 1,
    "answered_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "session_answers_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "answer_mutations" (
    "id" UUID NOT NULL,
    "session_id" UUID NOT NULL,
    "answer_id" UUID NOT NULL,
    "idempotency_key" TEXT NOT NULL,
    "response" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "answer_mutations_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "questions_question_set_id_order_key" ON "questions"("question_set_id", "order");
CREATE INDEX "questions_question_set_id_order_idx" ON "questions"("question_set_id", "order");
CREATE INDEX "question_sets_owner_id_created_at_idx" ON "question_sets"("owner_id", "created_at");
CREATE INDEX "question_sets_document_id_idx" ON "question_sets"("document_id");
CREATE INDEX "practice_sessions_owner_id_created_at_idx" ON "practice_sessions"("owner_id", "created_at");
CREATE INDEX "practice_sessions_question_set_id_status_idx" ON "practice_sessions"("question_set_id", "status");
CREATE UNIQUE INDEX "session_answers_session_id_question_id_key" ON "session_answers"("session_id", "question_id");
CREATE INDEX "session_answers_session_id_updated_at_idx" ON "session_answers"("session_id", "updated_at");
CREATE UNIQUE INDEX "answer_mutations_session_id_idempotency_key_key" ON "answer_mutations"("session_id", "idempotency_key");
CREATE INDEX "answer_mutations_answer_id_idx" ON "answer_mutations"("answer_id");

ALTER TABLE "question_sets" ADD CONSTRAINT "question_sets_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "question_sets" ADD CONSTRAINT "question_sets_document_id_fkey" FOREIGN KEY ("document_id") REFERENCES "documents"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "questions" ADD CONSTRAINT "questions_question_set_id_fkey" FOREIGN KEY ("question_set_id") REFERENCES "question_sets"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "practice_sessions" ADD CONSTRAINT "practice_sessions_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "practice_sessions" ADD CONSTRAINT "practice_sessions_question_set_id_fkey" FOREIGN KEY ("question_set_id") REFERENCES "question_sets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "session_answers" ADD CONSTRAINT "session_answers_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "practice_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "session_answers" ADD CONSTRAINT "session_answers_question_id_fkey" FOREIGN KEY ("question_id") REFERENCES "questions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "answer_mutations" ADD CONSTRAINT "answer_mutations_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "practice_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "answer_mutations" ADD CONSTRAINT "answer_mutations_answer_id_fkey" FOREIGN KEY ("answer_id") REFERENCES "session_answers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
