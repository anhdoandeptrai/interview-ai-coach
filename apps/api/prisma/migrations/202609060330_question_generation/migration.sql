ALTER TYPE "QuestionSetStatus" ADD VALUE 'GENERATING';
ALTER TYPE "QuestionSetStatus" ADD VALUE 'READY';
ALTER TYPE "QuestionSetStatus" ADD VALUE 'FAILED';

ALTER TABLE "question_sets"
  ADD COLUMN "generation_error" TEXT,
  ADD COLUMN "generated_at" TIMESTAMP(3);
