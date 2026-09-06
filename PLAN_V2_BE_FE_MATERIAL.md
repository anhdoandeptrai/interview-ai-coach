# Kế hoạch triển khai Interview AI Coach v2

## 1. Phạm vi và nguồn tham chiếu

Mục tiêu là hoàn thiện hệ thống Interview AI Coach theo hướng backend riêng làm nguồn dữ liệu tin cậy, Flutter làm learner app và React Admin làm cổng vận hành. Tài liệu `PLAN_MIGRATION_V2_BACKEND.docx` được dùng làm baseline kiến trúc và domain; các nội dung trong tài liệu đính kèm chỉ là yêu cầu kỹ thuật tham chiếu, không thay thế yêu cầu trực tiếp của chủ dự án.

Skill `ui-ux-pro-max` trong file ZIP đã được cài tại `~/.codex/skills/ui-ux-pro-max`. Skill này sẽ được dùng để tra cứu design system, UX guideline, chart và guideline riêng cho Flutter/React trong các task UI tiếp theo.

## Trạng thái triển khai hiện tại

Đã hoàn thành trên scaffold `/Users/ducdeptrai/Documents/Codex/2026-09-06/new-chat/Interview`:

- Local runtime: PostgreSQL, Redis, MinIO, Mailpit; Postgres dùng host port `55432` để tránh xung đột.
- API: NestJS health, JWT access/refresh rotation, Argon2, profile/settings, ownership-protected PDF upload và Swagger.
- Worker: BullMQ + `pdfjs-dist`, retry/backoff và trạng thái `UPLOADED → PROCESSING → READY|FAILED`.
- Admin: Material UI login/session, profile/settings, responsive upload card, signed MinIO upload và polling extraction.
- Learner: Flutter Material 3 login, secure session storage, PDF picker, upload/polling extraction.
- Contracts: shared TypeScript types và OpenAPI smoke check; UI/UX Pro Max design source of truth và Material tokens.
- Practice slice: question-set draft/publish, ownership checks, session state transitions, answer autosave with revision conflict and idempotent replay.
- AI generation boundary: BullMQ question-generation job, provider configuration guard, local contract stub, retry and `GENERATING → READY|FAILED` status persistence.
- AI run telemetry: provider/model/prompt version, token estimates, latency, cost field and Zod output validation persisted in `ai_runs`.
- Learner practice UI: upload → generate → publish → session → autosave answer → complete, with Material 3 loading/error/accessibility states.
- Evaluation/history: `COMPLETED → QUEUED → SUCCEEDED|FAILED`, validated feedback/score, `AiRun` telemetry and recent-session listing.
- Evaluation retry: a failed evaluation can be safely re-queued without changing the completed session or duplicating the unique evaluation record.
- Admin analytics: role-protected `/admin/analytics/overview`, `/admin/analytics/learners` and `/admin/analytics/leaderboard` return KPI, learner evidence and ranked progress signals; the MUI dashboard consumes these metrics with server-side search.
- Scoring slice: `rubric.v1` is a transparent weighted baseline (coverage 30%, specificity 25%, structure 20%, clarity 15%, concision 10%). Future learned models plug into `ScoringProvider` and must return the same versioned breakdown contract.
- Learned AI boundary: train voice, visual and content models offline from consented, human-labelled data; publish them behind `ScoringProvider` only after validation, bias checks and a model/version registry review.
- Media ingestion slice: signed session-scoped audio/video upload, consent version, checksum, retention flag and `media.analyze` job are now modeled; the initial worker records `MODEL_NOT_CONFIGURED` instead of inventing voice/visual scores.
- Mobile capture slice: Flutter camera preview requests platform permissions, records an audio-enabled video, uploads through the signed media boundary and renders upload state without importing `dart:io`.
- Media model adapter: `MEDIA_ANALYZER=json-http` can consume the validated `media-analysis` task while the future learned voice/visual service is being trained; `stub-for-contract-tests` remains fail-closed for local development.
- AI provider adapter: worker supports a validated `json-http` provider with timeout, bearer authentication, schema validation and usage/cost telemetry; local development remains on the explicit contract stub. `SCORING_PROVIDER` now separates the deterministic `rubric.v1` from the future `learned-json-http` scoring service, while OpenAI-like providers remain auxiliary for question generation and natural-language feedback.
- Learner history: Flutter loads recent owned sessions and renders status, score and feedback summary with Material 3 loading/empty states.

Checkpoint xác minh: API E2E `3/3` pass, live admin analytics smoke pass, live generation/evaluation smoke pass, `AiRun SUCCEEDED` telemetry, Admin typecheck/build pass, Flutter analyze pass, Prisma migration deploy pass. Bước tiếp theo của production rollout là kết nối AI gateway thật, thêm observability/load/security gates và migration dry-run/cutover.

## 2. Kiến trúc đích đề xuất

Chọn modular monolith TypeScript trước, có worker tách process. Cách này giữ một boundary triển khai đơn giản nhưng vẫn tách domain đủ rõ để tách service khi tải AI tăng.

```text
apps/
  api/                 NestJS REST API v1
  worker/              BullMQ workers: PDF, AI, report, migration
  admin-web/           React + Vite + MUI Admin
  learner/             Flutter mobile/web
packages/
  contracts/           OpenAPI source, generated TS/Dart clients, DTO fixtures
  design-system/       Material tokens, icon rules, chart rules, UX states
  config/              lint, format, tsconfig, commit hooks
infra/
  docker/              PostgreSQL, Redis, MinIO, Mailpit, observability
  ci/                  pipeline definitions and security checks
scripts/
  migration/           Firebase dry-run/import/verify tooling
docs/
  adr/                 architecture decisions and migration decisions
```

### Thành phần runtime

| Thành phần | Trách nhiệm | Baseline local |
|---|---|---|
| API | Auth, RBAC, ownership, business rules, REST/OpenAPI | NestJS + TypeScript strict |
| Worker | PDF/OCR, question generation, evaluation, report | BullMQ + Redis |
| Database | User, session, answer, score, audit, job metadata | PostgreSQL + Prisma |
| Object storage | PDF, avatar, audio/report với signed URL | MinIO local, S3/R2 production |
| Admin | Dashboard, moderation, settings, audit | React + MUI + React Query |
| Learner | Practice, capture mic/camera, offline draft | Flutter + Material 3 |
| AI gateway | Provider adapter, schema validation, cost/latency, prompt version | Server-side only |
| Local mail | Verify/reset-password dev flow | Mailpit |

## 3. Nguyên tắc không thay đổi

- Firebase chỉ được giữ trong migration utility tạm thời, không nằm trong runtime client v2.
- Không để Gemini/OpenAI key, service account, scoring formula hoặc admin credential trong Flutter/React bundle.
- Client không được tự quyết định score, role, ownership hoặc state transition; backend kiểm tra lại tất cả.
- AI trả JSON theo schema; lỗi provider, schema hoặc quota chuyển job sang trạng thái lỗi/retry, không sinh mock content.
- Upload dùng pre-signed URL; bucket không public; metadata và checksum lưu trong PostgreSQL.
- Metrics camera/mic mặc định lưu aggregate cần cho coaching; raw audio/frame chỉ bật khi có consent và retention policy.
- Mọi mutation nhạy cảm có idempotency key, request ID, audit log và test ownership/RBAC.

## 4. Bootstrap môi trường

### 4.1. Công cụ máy phát triển

Cài và pin các công cụ trong repo, không phụ thuộc version global không kiểm soát:

- Git, Docker Desktop và Docker Compose.
- Node.js LTS, Corepack/pnpm cho workspace TypeScript.
- Flutter stable và Dart SDK; Android Studio/Xcode nếu cần mobile build.
- Python 3 để chạy `ui-ux-pro-max` search scripts.
- `openapi-generator` hoặc tool tương đương được pin trong package/script của repo.

### 4.2. Lệnh khởi động sau khi source repo được đặt vào workspace

```bash
corepack enable
pnpm install
cp .env.example .env
docker compose -f infra/docker-compose.dev.yml up -d

pnpm --filter api prisma:generate
pnpm --filter api prisma:migrate
pnpm --filter api db:seed

pnpm --filter api dev
pnpm --filter worker dev
pnpm --filter admin-web dev

flutter pub get
flutter run -d chrome --dart-define-from-file=tool/env/local.json
```

Local services cần có healthcheck và tên cố định: `postgres`, `redis`, `minio`, `mailpit`. Có thể bật observability stack riêng bằng profile `observability`, tránh làm local startup nặng mặc định.

### 4.3. Biến môi trường tối thiểu

```dotenv
NODE_ENV=development
PORT=3000
DATABASE_URL=postgresql://app:app@localhost:5432/interview_coach
REDIS_URL=redis://localhost:6379
S3_ENDPOINT=http://localhost:9000
S3_REGION=us-east-1
S3_BUCKET=interview-coach-local
S3_ACCESS_KEY=local-access
S3_SECRET_KEY=local-secret
JWT_ACCESS_TTL=15m
JWT_REFRESH_TTL=30d
APP_WEB_URL=http://localhost:5173
MAILPIT_URL=http://localhost:8025
AI_PROVIDER=stub-for-contract-tests
```

Không commit `.env`, service-account JSON, API key, file report thật hoặc dữ liệu người dùng. `AI_PROVIDER=stub-for-contract-tests` chỉ dùng để test transport/schema; không được dùng làm fallback content trong production.

## 5. Kế hoạch Backend theo module

### Phase BE-0 — Contract và an toàn dữ liệu

1. Chốt data dictionary, retention, consent, timezone và score version.
2. Tạo ADR cho auth, storage, AI provider, offline conflict và cutover.
3. Backup Firestore/Auth/Storage; kiểm kê credential cần rotate/revoke.
4. Viết OpenAPI draft cho `/api/v1`, error envelope `{ code, message, details, requestId }` và pagination cursor.
5. Tạo fixture migration cho user, session cũ, subcollection và file thiếu.

Exit criteria: contract có review, backup có checksum, không còn secret chưa phân loại.

### Phase BE-1 — Foundation

- Config validation theo environment.
- Health/readiness, graceful shutdown, request ID, structured logging.
- Prisma schema/migration, seed role và admin bằng CLI server-side.
- JWT access token ngắn hạn, refresh rotation/revoke, Argon2, verify/reset password.
- RBAC, ownership guard, rate limit, CORS, security headers.
- OpenAPI/Swagger, exception filter, validation pipe, audit log abstraction.
- CI: format, lint, typecheck, unit test, e2e, migration check và dependency scan.

Exit criteria: register → verify → login → refresh → logout chạy được; refresh token cũ bị từ chối; test IDOR/RBAC pass.

### Phase BE-2 — Core product

- Profile/settings và avatar pre-signed upload.
- Document metadata, MIME/size/checksum, upload-complete flow.
- PDF extraction job với trạng thái `uploaded → processing → ready|failed`.
- Question set, question bank, version, category, difficulty, publish.
- Practice session/answer với autosave, revision/idempotency và transition server-side.
- Statistics, streak, XP, leaderboard server-side, cursor pagination và index.
- Report request/status/download URL có hạn dùng.

Exit criteria: learner có thể upload PDF → nhận question set → tạo session → lưu answer → xem progress mà refresh trang không mất dữ liệu.

### Phase BE-3 — AI platform

- `AiProvider` interface, provider adapter, timeout/retry/backoff.
- Prompt registry có `promptVersion`, `model`, `language`, `mode`, rubric.
- JSON schema validation, score clamp, redaction, token/cost/latency tracking.
- Question generation, answer evaluation, session analysis qua queue.
- Server-side score fusion versioned; lưu input reference và scoring version.
- Dead-letter queue, retry endpoint có kiểm soát và job progress API.

Exit criteria: provider lỗi không tạo điểm giả; schema sai bị reject; job retry không duplicate; dashboard cost/latency đọc được từ `ai_runs`.

### Phase BE-4 — Admin và migration

- Dashboard KPI, activity, mode distribution, top performers từ aggregation server-side.
- User/session/question bank/leaderboard/settings/audit APIs có role policy riêng.
- Firebase importer có `--dry-run`, `--apply`, `--limit`, `--resume-from`, `migration_runs`.
- Verify counts, ownership, score distributions, checksum file và conflict report.
- Cutover read-only → canary → production; Firebase chỉ được đóng sau rollback window.

## 6. Kế hoạch Flutter learner app

### Cấu trúc

```text
lib/
  app/                  router, theme, localization, app bootstrap
  core/                 errors, network, storage, permissions, analytics
  features/auth/        presentation, application, domain, data
  features/profile/
  features/documents/
  features/question_sets/
  features/practice/    session state, recorder, autosave, retry
  features/results/     score explanation, report, recommendations
  features/statistics/
  shared/               Material components and common widgets
```

Khuyến nghị dùng Riverpod cho state, Dio cho HTTP, immutable DTO generated từ OpenAPI và local draft store riêng. Tách interface cho `SpeechCapture`, `CameraMetrics` và `LocalDraftStore`; mobile và web là implementation khác nhau.

### Luồng ưu tiên

1. Auth/profile/settings.
2. Document upload bằng signed URL.
3. Question set job progress.
4. Practice session: question, mic/camera consent, transcript, autosave, retry.
5. Result: content/voice/non-verbal tách riêng, giải thích “insufficient data” thay vì hiển thị 0.
6. History/statistics/leaderboard/offline sync.

### Quy tắc Flutter cần giữ

- Dùng `LayoutBuilder`/breakpoint, không hard-code chiều rộng theo thiết bị.
- `Form` + validation khi submit; dispose controller/recorder/stream.
- Không import `dart:io` trong đường chạy web; dùng abstraction với `Uint8List`/`XFile`.
- Permission mic/camera hiển thị trước khi capture; nêu rõ dữ liệu nào gửi AI và lưu bao lâu.
- Offline chỉ giữ draft/queue; không tự tạo score server giả.
- Có skeleton, empty, error, retry, autosave status và reduced-motion behavior.

## 7. Kế hoạch React Admin

### Cấu trúc

```text
src/
  app/                  router, providers, theme, error boundary
  infrastructure/       http client, auth, generated API, telemetry
  features/dashboard/
  features/users/
  features/sessions/
  features/question-bank/
  features/leaderboard/
  features/settings/
  features/audit/
  shared/ui/             MUI wrappers, table, filters, feedback states
```

Khuyến nghị React Query cho server state, React Hook Form + Zod cho form, route-level lazy loading và generated TypeScript client từ OpenAPI. Table lớn dùng server pagination/filter/sort; chỉ virtualize khi danh sách thực sự dài.

### Route và quyền

- Route guard chỉ cải thiện UX; API vẫn là nơi enforce RBAC.
- `admin`, `content_manager`, `support` có policy và menu khác nhau.
- Mutation nhạy cảm cần confirm, reason, audit result và optimistic update tắt mặc định.
- Filter/sort/date range lưu vào URL để share và reload không mất context.
- Modal/dialog phải trap focus, trả focus về trigger và có `aria-live` cho job status.

## 8. Design system Material 3 và UI/UX Pro Max

### Token nền tảng

Thiết kế một bộ token dùng chung cho Flutter và React, sau đó map sang Material 3 `ColorScheme` và MUI theme:

- Shared implementation source: `packages/design-system/tokens.json`.
- Light palette: primary `#B83E6B`, background `#FFF9FB`, surface `#FFFFFF`, text `#321B26`.
- Dark palette: primary `#F3A0BE`, background `#1A1015`, surface `#21151B`, text `#FFEAF1`.
- Secondary is `#7F5A68` light / `#E6A9BA` dark; tertiary is `#765C9E` light / `#D1B8F4` dark.
- Dark mode: tạo color scheme riêng, không đảo màu máy móc; kiểm tra contrast tối thiểu 4.5:1.
- Font UI: Roboto hoặc Inter để khớp Material; Fira Code chỉ cho metric/technical value nếu cần.
- Icon: một bộ SVG nhất quán (Material Symbols hoặc Lucide); không dùng emoji làm icon.

### Component map

| Use case | Flutter Material 3 | React Admin MUI |
|---|---|---|
| App shell | NavigationRail/NavigationDrawer, AppBar | Drawer, AppBar, Breadcrumbs |
| KPI | Card + Semantics | Card + accessible metric label |
| Data list | PaginatedDataTable/Sliver list | DataGrid/Table + server pagination |
| Status | Chip/Badge/LinearProgressIndicator | Chip/Badge/LinearProgress |
| Async job | Skeleton, ProgressIndicator, SnackBar | Skeleton, CircularProgress, Snackbar |
| Confirm action | AlertDialog/BottomSheet | Dialog with focus trap |
| Form | TextFormField, InputDecoration, Stepper | TextField, FormControl, Dialog/Drawer form |
| Chart | Accessible chart + table fallback | Recharts/ApexCharts + table fallback |

### UX bắt buộc

- Practice là màn hình tập trung: camera preview không che câu hỏi, mic/camera status luôn rõ.
- Loading trên 300 ms phải có skeleton/spinner; nút async phải disable để tránh double submit.
- Empty state phải có giải thích và CTA tiếp theo; error phải có retry và request ID khi cần hỗ trợ.
- Mọi click target có hover/pressed/focus/disabled state; không gây layout shift.
- Responsive test ở 375, 768, 1024 và 1440 px; không horizontal overflow.
- Chart có label, pattern/shape ngoài màu, tooltip và bảng dữ liệu thay thế; radar tối đa 5–8 trục.
- Reduced motion, keyboard navigation, semantic label và screen-reader announcement là acceptance criteria.

### UI Pro Max workflow cho từng page

1. Chạy search `--design-system` cho product/page context.
2. Chạy stack search riêng cho `flutter` hoặc `react`.
3. Ghi rule vào `packages/design-system/MASTER.md`.
4. Nếu page có ngoại lệ, ghi `packages/design-system/pages/<page>.md`.
5. Implement bằng Material component trước; chỉ custom component khi Material không đủ.
6. Review light/dark, loading/empty/error, responsive và accessibility trước khi merge.

## 9. CI/CD và chất lượng

### Pull request gates

```text
format → lint → typecheck → unit test → e2e contract test
→ prisma migrate check → OpenAPI diff → build
→ dependency/license scan → secret scan → container scan
```

### Test pyramid

- Backend unit: domain rules, state transition, score fusion, permission policy.
- API integration: contract, validation, pagination, idempotency, signed URL.
- Worker integration: retry, dead-letter, malformed AI JSON, job dedupe.
- Flutter golden/widget: theme, responsive practice/result, accessibility semantics.
- React component/e2e: auth, table filter, settings save, audit confirmation, job polling.
- Full E2E: register → upload → extraction → generate → practice → evaluate → complete → report → admin view.

## 10. Lộ trình thực hiện

### Sprint 1 — Foundation

Monorepo, Docker local, config, health, Prisma baseline, OpenAPI skeleton, Material tokens, app shells.

### Sprint 2 — Auth and profile

Auth/refresh/verify/reset, RBAC, profile/settings, admin shell, Flutter login/profile.

### Sprint 3 — Documents and questions

Signed upload, PDF job, question-set job, question bank, learner document/question screens.

### Sprint 4 — Practice loop

Session state machine, answer autosave, voice/camera interfaces, admin session detail.

### Sprint 5 — AI and results

Provider adapter, evaluation, fusion, session analysis, result screen, report job.

### Sprint 6 — Analytics and hardening

Statistics/leaderboard, audit/settings, load/security/accessibility tests, migration dry-run.

### Sprint 7 — Cutover

Staging import, reconciliation, canary clients, monitoring, rollback drill, Firebase runtime removal.

## 11. Definition of Done mở rộng

- API v1 và generated clients được review; không có client đọc DB trực tiếp.
- Mọi endpoint có validation, ownership/RBAC và test tương ứng.
- Không có secret, Firebase runtime dependency hoặc AI key trong client bundle.
- Migration dry-run có counts/checksums/conflicts; unresolved conflict phải có owner và quyết định.
- Practice E2E pass trên Flutter web và tối thiểu một mobile target.
- Admin có pagination, audit, settings lưu thật và không lộ PII ngoài policy.
- UI pass Material 3 theme, light/dark, responsive, keyboard/screen reader và reduced motion.
- Backup/restore, rate limit, observability, rollback và DLQ đã diễn tập trên staging.
- `flutter analyze`, `flutter test`, admin lint/build, backend lint/typecheck/test pass trên CI sạch.

## 12. Việc cần làm ngay khi có source repo

1. Đặt source Flutter và `web_admin` vào repo/workspace, giữ lại commit hiện tại để rollback.
2. Tạo branch `migration/backend-v2` và chụp inventory dependency/secret trước khi đổi package.
3. Thêm monorepo/infra skeleton và chạy local health checks.
4. Chốt OpenAPI cho auth/profile/documents/practice trước khi viết màn hình mới.
5. Chọn một vertical slice hoàn chỉnh: login → upload PDF → question set → một answer → result stub có schema thật.
6. Sau khi slice pass, mới mở rộng AI, statistics và migration; không chạy `flutter pub remove firebase_*` trước khi toàn bộ import đã được thay thế.

## 13. Trạng thái triển khai hiện tại

- Đã có vertical slice chạy thật cho ba role: Learner, Recruiter và University Admin.
- Learner đã có Material 3 light/dark, common UI package, camera/media consent, practice history, public leaderboard và danh sách cơ hội tuyển dụng.
- Recruiter đã có organization, opportunity draft/publish và learner application với ownership/role checks.
- Recruiter talent discovery đã có tìm kiếm trên public learner ranking và mở profile/CV theo privacy controls.
- Verification gate: recruiter opportunities remain draft until a university admin marks the organization `VERIFIED`; the API rejects premature publishing.
- Recruiter web đã có workspace Material để đăng ký/đăng nhập, quản lý organization, publish cơ hội và xem applicant practice summary.
- Admin và Recruiter web dùng chung package `@interview/design-system` cho theme Material, sidebar, PageHeader, StatCard, StatusChip và các trạng thái loading/empty; khác biệt chỉ còn ở dữ liệu/nghiệp vụ.
- Recruiter messaging slice: workspace có trang Inbox riêng trong sidebar kiểu Admin, conversation thread, mark-read, notifications và message trực tiếp theo application.
- Mọi shortcut Message từ applicant/talent đều điều hướng vào Inbox và chọn/tạo đúng thread; dialog không còn là workspace messaging chính.
- Recruiter practice evidence: applicant review hiển thị các session INTERVIEW/PRESENTATION đã hoàn thành, điểm, feedback đã sanitize và trạng thái phân tích media; không trả raw media cho recruiter.
- Recruiter interview invitation: recruiter có action mời phỏng vấn, API cập nhật shortlist, gửi notification có action `INTERVIEW_INVITE` và ghi audit event.
- University Admin đã có overview analytics, learner explorer, leaderboard và các chỉ số media readiness.
- Worker giữ ranh giới provider để có thể thay rubric stub bằng model tự huấn luyện; media voice/non-verbal hiện fail-closed khi chưa đủ dữ liệu.
- Đã hoàn thiện thêm: recruiter workspace với notifications, inbox/messaging và audit; university organization verification; public leaderboard profile với email/bio/CV visibility controls; CV-to-job compatibility threshold; mobile Home-first IA với Inbox dock.
- Job-specific compatibility rubric: recruiter có thể cấu hình trọng số kỹ năng bắt buộc/kỹ năng ưu tiên/ngữ cảnh và ngưỡng mời phỏng vấn cho từng opportunity; backend kiểm tra tổng trọng số bằng 100 và trả breakdown minh bạch cho mobile/recruiter.
- Public leaderboard: endpoint ranking/profile không yêu cầu đăng nhập; privacy controls trên learner vẫn quyết định email, bio và CV nào được hiển thị công khai.
- Messaging consent: learner Profile có quyền `allowRecruiterMessages`; API chặn recruiter mở hoặc tiếp tục conversation khi learner tắt quyền, còn learner vẫn có thể chủ động liên hệ.
- Talent direct messaging: Recruiter có thể mở direct conversation từ public learner profile, nhưng chỉ khi learner bật `allowRecruiterMessages`; mọi message tiếp tục được kiểm tra consent.
- Mobile Inbox route: Inbox được mở thành route riêng từ dock dưới taskbar; thread cũng có route riêng để giữ đúng trải nghiệm messaging trên mobile.
- AI research consent: learner có thể opt-in riêng cho dữ liệu luyện AI; Admin tải được `research.v1` NDJSON đã pseudonymize, không gồm raw media, và export được audit.
- AI training baseline: `pnpm ai:train:baseline` đọc dataset NDJSON đã consent, train candidate `learned-content.linear.v0`, xuất metrics train/validation và giữ production authority ở `rubric.v1` trong shadow mode.
- Migration readiness: `pnpm migration:dry-run` kiểm tra Prisma status không ghi dữ liệu, đếm migration và tạo checksum từng file SQL; legacy importer/cutover vẫn cần chạy riêng khi có source dữ liệu cũ.
- Các phần còn lại của roadmap: consent-aware recruiter messaging nâng cao, legacy migration cutover và production model governance/canary. University learner export, audit export, consent-filtered research dataset manifest, offline baseline training, `learned-file` inference, job-specific rubric configuration và ranked applicant ordering theo compatibility/readiness đã hoàn tất.
- Recruiter vận hành production slice: opportunity có thể chỉnh sửa khi còn active, đóng tin tuyển dụng idempotent, learner bị chặn apply vào tin đã đóng, và mọi thay đổi quan trọng được audit.
- Internationalization: dùng key ổn định dạng `namespace.action`, không dùng raw text trong code. Admin import một file `.xlsx` với cột `key`, `en`, `vi`, `ja`…; backend version hóa catalog và mobile/web tải catalog qua `/i18n/catalog`.
