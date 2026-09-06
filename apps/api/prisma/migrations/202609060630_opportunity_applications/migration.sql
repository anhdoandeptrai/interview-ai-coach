CREATE TYPE "ApplicationStatus" AS ENUM ('APPLIED', 'SHORTLISTED', 'REJECTED', 'WITHDRAWN');

CREATE TABLE "opportunity_applications" (
  "id" UUID NOT NULL,
  "opportunity_id" UUID NOT NULL,
  "learner_id" UUID NOT NULL,
  "status" "ApplicationStatus" NOT NULL DEFAULT 'APPLIED',
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "opportunity_applications_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "opportunity_applications_opportunity_id_learner_id_key" ON "opportunity_applications"("opportunity_id", "learner_id");
CREATE INDEX "opportunity_applications_learner_id_status_created_at_idx" ON "opportunity_applications"("learner_id", "status", "created_at");
CREATE INDEX "opportunity_applications_opportunity_id_status_created_at_idx" ON "opportunity_applications"("opportunity_id", "status", "created_at");

ALTER TABLE "opportunity_applications" ADD CONSTRAINT "opportunity_applications_opportunity_id_fkey" FOREIGN KEY ("opportunity_id") REFERENCES "opportunities"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "opportunity_applications" ADD CONSTRAINT "opportunity_applications_learner_id_fkey" FOREIGN KEY ("learner_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
