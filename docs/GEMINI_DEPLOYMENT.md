# Gemini rollout and data handling

The shared server-only adapter supports Gemini for CV question generation, evidence-based CV matching, answer-content assessment and post-practice chat. The default model is `gemini-3.8-flash`, configurable with `GEMINI_MODEL`. Structured outputs are schema-validated before use; the API/worker apply the existing scoring weights.

Gemini remains disabled by default. To enable after the key has been validated and a deployment smoke test is approved, set `AI_PROVIDER=gemini` and `SCORING_PROVIDER=gemini`, inject `GEMINI_API_KEY` from the deployment secret manager, and set `GEMINI_MODEL`/`GEMINI_TIMEOUT_MS` as needed. Do not place the key in Flutter, source control, a checked-in `.env`, logs, or this document. Production configuration rejects a Gemini provider without the server-side key.

Each learner must opt in separately through Profile settings:

- “Cho phép AI bên ngoài xử lý văn bản” uses consent version `external-text-ai.v1` and covers the minimum CV, answer, and chat text needed for the requested feature. Direct email/phone/link identifiers and the learner display name are redacted before a Gemini or JSON HTTP request. Legacy Gemini-only consent does not authorize a configured external provider. If the learner declines, local question templates, rubric scoring, lexical CV matching, and local post-practice coaching remain available.
- “Dùng tín hiệu khuôn mặt trong điểm readiness” uses consent version `facial-scoring-consent.v2` and covers the locally computed camera-facing approximation, head pose and aggregate expression variation. It is not sent to Gemini or exposed as a distribution to recruiters. Revoking or granting this choice queues re-evaluation of eligible completed v2 sessions so their readiness scores reflect the current choice.

The camera room sends no frame, crop, face embedding, video, audio, or expression distribution to an AI provider. Content dimensions come from answer text; delivery dimensions come from separate speech and on-device face summaries. The worker combines them using the practice mode's target weights and the signals actually available. Recruiters see the total practice score/readiness and CV compatibility order; no automatic candidate rejection is performed.

Chat history is stored in the application database. Each Gemini turn uses the stateless Interactions API with `store=false`; the backend sends only the app-managed recent text history and the relevant practice summary. A successful database save is idempotent by session/thread and idempotency key. Users can reload or delete the per-session chat.

Before enabling Gemini in production:

1. Apply Prisma migrations and run API/worker/mobile tests with mocked Gemini; keep real keys out of CI.
2. Confirm the key belongs to the intended Google project and is valid for the Gemini Developer API. Do not copy a key into chat for troubleshooting.
3. Verify a minimal server-side request and structured response, then review latency, token counts, failure logs, consent audit events, and fallback behavior.
4. Verify on real iOS and Android devices that no media or facial distribution leaves the device and that consent-off sessions use local processing.

The current repository/runtime has not yet provided the user’s external key or real-device/production smoke-test result. Therefore Gemini must stay disabled in deployment until those checks are completed.
