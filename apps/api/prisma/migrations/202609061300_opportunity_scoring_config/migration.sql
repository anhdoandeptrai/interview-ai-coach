ALTER TABLE "opportunities"
  ADD COLUMN "required_weight" DOUBLE PRECISION NOT NULL DEFAULT 70,
  ADD COLUMN "preferred_weight" DOUBLE PRECISION NOT NULL DEFAULT 20,
  ADD COLUMN "context_weight" DOUBLE PRECISION NOT NULL DEFAULT 10,
  ADD COLUMN "match_threshold" DOUBLE PRECISION NOT NULL DEFAULT 60;

ALTER TABLE "opportunities"
  ADD CONSTRAINT "opportunities_scoring_weights_check"
  CHECK ("required_weight" >= 0 AND "preferred_weight" >= 0 AND "context_weight" >= 0
    AND "required_weight" + "preferred_weight" + "context_weight" = 100),
  ADD CONSTRAINT "opportunities_match_threshold_check"
  CHECK ("match_threshold" >= 0 AND "match_threshold" <= 100);
