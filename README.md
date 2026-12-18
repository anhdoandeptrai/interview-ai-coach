# Interview AI Coach v2

Foundation workspace for the backend migration and frontend clients described in `PLAN_V2_BE_FE_MATERIAL.md`.

> **Tài liệu hệ thống hiện tại:** [`docs/wiki/index.md`](docs/wiki/index.md) là wiki được duy trì để mô tả mã nguồn và môi trường triển khai hiện có trong kho mã này. Danh sách mốc bên dưới và các báo cáo kiểm tra cũ ghi lại những giai đoạn trước, có thể không khớp với production hiện tại. Đặc biệt, ứng dụng mobile và hai cổng web production dùng Cloudflare Worker; NestJS/BullMQ là backend local/song song riêng.

## Start the full local stack

```bash
pnpm install
pnpm infra:up
```

`pnpm infra:up` checks Docker Desktop, starts PostgreSQL, Redis, MinIO,
Mailpit, the API and the worker, applies migrations, seeds local accounts and
waits for database, Redis, storage, API and worker readiness.

Health endpoints:

- <http://localhost:3000/api/v1/health/live>
- <http://localhost:3000/api/v1/health/ready>
- <http://localhost:3000/api/v1/health/worker>

Useful commands:

```bash
pnpm infra:status
pnpm infra:e2e
pnpm infra:logs
pnpm infra:down
pnpm infra:reset -- --yes  # destructive: removes local volumes
```

PostgreSQL is exposed on host port `55432` to avoid conflicts with a local PostgreSQL instance.

Swagger: <http://localhost:3000/docs>

Practice V1 runs camera/microphone analysis on-device and sends only the
aggregate coaching summary to the API; it does not upload raw video or audio.
For mobile API access use `http://127.0.0.1:3000/api/v1` on the iOS simulator,
`http://10.0.2.2:3000/api/v1` on the Android emulator, or
`http://<LAN_IP>:3000/api/v1` on a physical Android device.

Production deployment is documented in [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).
The API and worker use the Dockerfiles in `infra/`; Vercel is intended for the
two web frontends only.

Admin shell:

```bash
pnpm dev:admin
```

Recruiter shell:

```bash
pnpm dev:recruiter
```

Recruiter web: <http://localhost:5174>. It supports recruiter registration/login, organization setup, opportunity draft/publish and applicant review with practice score summaries.

The Admin shell now signs in with the seeded local account, loads `/me`, settings and live admin analytics, uploads PDF documents through a signed MinIO URL, polls extraction, and starts question generation.

Local admin credentials are read from `apps/api/.env` (`SEED_ADMIN_PASSWORD`). Run `pnpm --filter @interview/api db:seed` after changing that value.

Local demo accounts (all use password `123456`, minimum 6 characters):

- University admin: `devadmin@gmail.com`
- Recruiter: `devtuyendung@gmail.com`
- Learner: `devuser@gmail.com`

Role boundaries:

- Learner mobile: personal CV/profile, interview or presentation practice, camera/media coaching, public ranking, opportunities, CV-to-job matching and application messaging.
- Recruiter web: organization, job creation/publishing, public talent discovery, candidate practice signals, per-session interview evidence, shortlist/reject, interview invitation and application messaging.
- University admin web: operational overview, learner explorer, public ranking oversight, recruiter verification, settings and audit trail.
- Shared web UI: Admin and Recruiter use `@cas/common-ui` 0.220.1 on React 19. Each portal mounts one `CommonProvider` and one authenticated `AdminTemplate`; each page owns a content-only `BaseLayout`. Tables, fields, dialogs, locale and themes use the public CAS components. `@interview/design-system` retains Interview branding, product layouts, KPIs and realtime/notification adapters. Theme and shell preferences are scoped by portal and user.

Flutter shell:

```bash
cd apps/learner
flutter pub get
flutter run -d chrome --dart-define-from-file=tool/env/local.json
```

## Current checkpoint

- Phase 0: workspace, local infrastructure, environment contract and UI Pro Max design system.
- BE-1: NestJS API foundation, request validation, health endpoint, Swagger and JWT auth.
- Auth slice: register/login/refresh rotation/logout and ownership-protected `/me`.
- BE-2 first slice: pre-signed PDF upload URL, MinIO storage boundary and document status transition.
- Worker slice: BullMQ document extraction with `pdfjs-dist`, retry/backoff and `READY/FAILED` status.
- Profile slice: server-backed `/me` and `/me/settings` APIs.
- FE shell: React Admin MUI theme and Flutter Material 3 theme.
- FE integration slice: shared TypeScript contracts, Admin auth/session/profile/settings, signed PDF upload UX, Flutter secure session storage, learner login and upload/polling flow.
- BE-2 practice slice: question-set draft/publish, ownership checks, practice session state machine, answer autosave with revision conflict detection and idempotency key replay.
- BE-3 first slice: question generation job boundary, provider guard, local contract stub, retry/failure status and `GENERATING → READY|FAILED` lifecycle.
- BE-3 telemetry slice: `AiRun` persistence for provider/model/prompt version, token estimates, latency, cost and failure status; Zod validation protects generated question shape.
- FE practice slice: Flutter upload → generated question set → publish → practice session → answer autosave → complete flow with Material 3 feedback states.
- Evaluation/history slice: completed sessions can enqueue answer evaluation, persist score/feedback, retry failed evaluations, and expose recent owned practice sessions.
- Admin analytics slice: role-protected overview metrics for learners, sessions, processed documents and evaluation score.
- Admin reporting slice: university admins can export filtered learner evidence and audit events as CSV for handover and research reporting.
- AI research dataset slice: learners opt in separately; Admin can export a pseudonymized `research.v1` NDJSON manifest containing consented answer/evaluation rows and derived media features without raw media.
- Migration readiness: `pnpm migration:dry-run` verifies the live Prisma schema is up to date and reports migration SQL checksums without mutating data.
- AI training baseline: `pnpm ai:train:baseline --input=<research.ndjson> --output=<model.json>` produces a versioned candidate with validation metrics and shadow-only rollout metadata; it does not replace the production rubric automatically.
- Admin learner slice: role-protected learner explorer and leaderboard with server-side search, score average/best and confidence signal.
- Scoring slice: interview and presentation rubrics with weighted content breakdown (coverage 30%, specificity 25%, structure 20%, clarity 15%, concision 10%); available delivery signals retain proportional weight and results include evidence and score composition.
- Learned AI seam: worker exposes a stable `ScoringProvider` contract; future voice/vision/content models can replace the rubric provider without changing API, Admin or Flutter contracts.
- Media consent slice: practice sessions can create signed audio/video uploads with consent version, SHA-256, raw-retention flag and worker analysis status; missing models remain explicitly `INSUFFICIENT_DATA`.
- Mobile capture slice: Flutter now has a Material camera consent/recording flow with audio-enabled video capture, signed upload, checksum completion and explicit upload/analyzing states.
- Media analysis boundary: `MediaAnalysisProvider` validates voice/non-verbal feature schemas and supports the zero-cost `local-heuristic-v1` capture validator plus a future learned model or JSON gateway without changing client contracts. Local mode reports readiness only and fails closed on invalid/too-small captures.
- Shared design tokens: pastel rose/lavender light and dark palettes are stored in `packages/design-system/tokens.json` and mapped to MUI and Flutter Material 3.
- Shared mobile UI package: reusable Material 3 theme, navigation, metric, status, score, progress, empty and error components live in `packages/mobile_ui` and are consumed by the learner app.
- Role separation: the system now uses `LEARNER`, `RECRUITER` and `UNIVERSITY_ADMIN`; the seeded admin is migrated to `UNIVERSITY_ADMIN` and admin analytics is protected by that role.
- Public ranking: `/api/v1/leaderboard` and public learner profiles are readable without login; email, bio and CV visibility are independently controlled in the learner Profile, while media and administrative fields remain private.
- Messaging consent: learners can independently allow or block recruiter-initiated application messages; the API enforces the setting for both starting and continuing a conversation.
- Talent messaging: Recruiters can start a direct conversation from a privacy-filtered public learner profile; learner recruiter-message consent is enforced server-side.
- Opportunity vertical slice: recruiters can create organizations and publish opportunities, while learners can browse public opportunities and apply once; API contracts, migrations, mobile UI and E2E coverage are included.
- Organization verification gate: recruiter publishing is blocked until University Admin verifies the organization, with the policy enforced server-side and covered by E2E.
- Recruiter web slice: a Material recruiter workspace now manages organizations, opportunity lifecycle and applicant review through the protected recruiter API.
- Recruiter lifecycle slice: recruiter-owned opportunities can be edited while active, published only after university verification, and closed with an audit event so learners cannot apply to retired roles.
- Centralized i18n foundation: the API stores versioned translation catalogs, the University Admin can import an Excel workbook with `key`, `en`, `vi`, `ja`… columns, and web/mobile clients load the active catalog with English fallback.
- Recruiter inbox slice: the workspace now has a dedicated Inbox page in the shared Admin-style sidebar shell, with conversation threads, mark-read state and direct application messaging.
- Realtime synchronization: the API exposes an authenticated SSE stream at `/api/v1/realtime/stream`, backed by Redis pub/sub for API/worker fan-out. Web inboxes consume events and refetch authoritative REST data; mobile keeps incremental REST polling as a battery- and Render-Free-safe fallback.
- Recruiter messaging entry points: applicant and talent “Message” actions open or create the selected thread in the Inbox page; compose dialogs are not used as the primary messaging workspace.
- Candidate review slice: recruiter applications now include the latest processed CV excerpt, required-skill matches, reproducible CV compatibility score and practice readiness signals.
- Recruiter ranking slice: applications are ranked server-side by CV compatibility, then practice readiness, with an explicit rank and score breakdown shown in the recruiter workspace.
- Talent discovery slice: Recruiters can search the public learner ranking and open privacy-filtered learner profiles/CV summaries before contacting a candidate.
- Practice evidence slice: recruiter applicant review now includes the latest completed interview/presentation sessions, scores, sanitized feedback and media-analysis readiness without exposing raw media.
- Interview invitation slice: recruiters can send an explicit interview invitation; the learner receives a consent-safe notification and is routed back to Jobs to choose Interview or Presentation practice.
- Job-specific matching rubric: each opportunity can define required/preferred/context weights plus an interview threshold; the API enforces a 100-point total and exposes the same breakdown to learners and recruiters.
- Camera-first practice flow: mobile now asks for Interview or Presentation, question count and time budget, sends those settings to the API, then opens a dedicated camera practice room after AI question generation succeeds.
- Mobile information architecture: the learner app uses four primary destinations (Home, Practice, Jobs, Profile); the public ranking is embedded in Home, and Inbox is a persistent dock below the taskbar instead of a fifth navigation tab.
- Mobile Inbox: the Inbox dock opens a dedicated Inbox route, and each conversation opens a dedicated conversation route rather than using a modal dialog as the primary workspace.
- AI provider slice: a shared API/worker Gemini adapter with bounded timeout, schema validation, text minimization and token/latency telemetry; local providers remain the safe default until a server-side secret is verified.
- Self-trained AI service: `services/ai-model` provides a private FastAPI `/ai` contract, reviewed content/media artifact loading, signed media URL input and offline trainers. The production worker remains on the safe local provider until a human-labeled, validated artifact is published.
- Admin AI observability slice: overview analytics now expose AI run count, failure count, average latency and estimated cost micros for research monitoring.
- Validation checkpoint: typecheck, OpenAPI, Prisma migration deploy, API e2e (including recruiter flow and audit CSV), worker tests, Admin production build, mobile UI tests, Flutter analyze and debug APK build pass.

The NestJS/BullMQ worker defaults to local providers: `AI_PROVIDER=local-v1`, `SCORING_PROVIDER=rubric.v1` and `MEDIA_ANALYZER=local-heuristic-v1`. The production Cloudflare Worker has its own optional Gemini configuration (`GEMINI_API_KEY`, `GEMINI_MODEL`) and requires current learner text consent; face direction, head pose and expression variation require separate current consent. See [Gemini rollout and data handling](docs/GEMINI_DEPLOYMENT.md), [practice flow details](docs/PRACTICE_FLOW.md) and [the system wiki](docs/wiki/index.md).

The generated UI Pro Max source of truth is at `design-system/interview-ai-coach/MASTER.md`; implementation tokens are at `packages/design-system/tokens.json`.

The learned-model boundary, dataset/privacy gates and rollout path are documented in `docs/AI_TRAINING_PIPELINE.md`.

The workspace is intentionally ready to receive the original source repositories under `Interview/apps` or `Interview/packages`; the attached DOCX baseline is documented in `../outputs/PLAN_V2_BE_FE_MATERIAL.md`.
