# AI training and scoring boundary

> **Phạm vi tài liệu:** quy trình huấn luyện mô hình đã học, provider `learned-*` và các điểm nối sâu dưới đây thuộc backend NestJS/BullMQ và dịch vụ nghiên cứu. Production đi qua Cloudflare Worker; Worker có Gemini tùy chọn cho sinh câu, chấm nội dung và chat cùng rubric cục bộ, nhưng chưa dùng mô hình đã huấn luyện hoặc pipeline media trong tài liệu này. Xem [kiến trúc hệ thống](wiki/architecture.md), [tình trạng tính năng](wiki/feature-status.md) và [cấu hình Gemini Worker](GEMINI_DEPLOYMENT.md).

## Product decision

The platform owns the score. External LLM APIs are auxiliary providers for question generation, transcript cleanup and natural-language feedback. A provider must never silently become the source of truth for ranking or certification.

## Current vertical slice

- `rubric.v1` provides a deterministic baseline for text practice.
- `local-v1` provides context-aware, zero-cost question generation from extracted CV text. It is a reliable product fallback, not a claim of a trained foundation model.
- Weights are coverage 30%, specificity/evidence 25%, structure 20%, clarity 15% and concision 10%.
- Every result stores `scoreVersion`, provider/model metadata and an evidence breakdown.
- The local media analyzer validates the uploaded audio/video container and size, then reports conservative readiness. It never fabricates emotion, gaze, speaking-rate or filler metrics; those remain `null` until a validated voice/vision model is configured.
- Learners can explicitly opt in with `researchDataConsent`; Admin exports only consented, pseudonymized answer/evaluation rows and derived media features as `research.v1` NDJSON. Raw media/object keys are never included.
- Every research export creates an `admin.ai_dataset.exported` audit event with dataset version, row count and raw-media policy.

## Learned-model path

1. Capture only with explicit media consent and separate research consent; store derived aggregates by default and keep raw audio/video behind a separate retention policy.
2. Build a labelled dataset using a rubric and at least two human raters. Track rater agreement and disagreement instead of collapsing disagreement into fake certainty.
3. Extract modality features server-side: transcript/content, speaking rate and pauses, pitch/energy, face landmarks, gaze and head pose.
4. Train separate content, voice and visual models offline. Start with interpretable small models; compare against `rubric.v1` before considering a larger multimodal model.
5. Publish a model only with `modelVersion`, `datasetVersion`, `featureSetVersion`, calibration, subgroup metrics and a rollback artifact.
6. Implement the model behind `ScoringProvider`. The API, Admin and Flutter clients consume the same `CoachingInsight` and score-breakdown contract.
7. Run shadow evaluation first, then a reviewed canary. Never update production scores from an unreviewed live-learning loop.

## Implemented handoff points

- Set `AI_PROVIDER=local-v1` for zero-cost context-aware question generation (the production Docker default).
- Set `SCORING_PROVIDER=rubric.v1` for the reproducible local baseline.
- Set `SCORING_PROVIDER=learned-json-http` with `SCORING_API_URL`, `SCORING_API_KEY` and `SCORING_MODEL` to route evaluation to a trained model service. Its response is schema-validated before persistence.
- Set `SCORING_PROVIDER=learned-file` and `SCORING_MODEL_PATH` to evaluate with a locally exported candidate JSON when an HTTP model service is not yet available. The response is still versioned and marked as learned content scoring.
- `services/ai-model` contains a private FastAPI model service plus content/media trainers. It accepts the existing `/ai` contract, loads only `PUBLISHED` artifacts, and receives a short-lived signed media URL from the worker.
- Follow `docs/AI_TRAINING_OPERATIONS.md` for consent, two-rater labeling, dataset validation, candidate review and production rollout.
- Use the Admin “Export consented dataset” action or `GET /api/v1/admin/analytics/ai-dataset/export` to obtain `research.v1` NDJSON. The export includes a manifest, pseudonymous learner references, text labels and derived media features; it excludes raw media and object keys.
- Use `pnpm migration:dry-run` before a deployment to verify migration status and SQL checksums without writing to the database.
- Run `pnpm ai:train:baseline --input=<research.ndjson> --output=<model.json>` to train the offline `learned-content.linear.v0` candidate. The job requires at least five labelled answers, reports train/validation MAE/RMSE, and emits `status: CANDIDATE` with shadow rollout; it never changes production score authority automatically.
- Recruiter opportunity matching uses a separate transparent rubric. Each opportunity may set required-skill, preferred-skill and role-context weights (must total 100) plus an interview threshold; legacy opportunities retain 70/20/10 and threshold 60.

## Acceptance gates

- Provider/schema failure produces a retryable job failure, never a fabricated score.
- Missing audio/video produces `INSUFFICIENT_DATA`, never score `0`.
- Score changes are reproducible from the stored version and input references.
- Admin rankings expose score and confidence context, not only a leaderboard number.
- Consent, deletion and export requests can be audited before the research dataset is used.
