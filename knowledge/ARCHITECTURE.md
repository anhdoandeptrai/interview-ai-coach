# Kiến trúc

API NestJS/Swagger với ValidationPipe, auth JWT guard và Prisma/PostgreSQL. Worker xử lý job; README ghi Redis, MinIO và Mailpit trong local stack. Provider tách tại packages/ai-provider. Learner có views và viewmodels; services/ai-model chứa entry Python phục vụ model.

Nguồn đã đối chiếu:

- `README.md`
- `PLAN_V2_BE_FE_MATERIAL.md`
- `apps/api/src/main.ts`
- `apps/api/src/auth/jwt-auth.guard.ts`
- `apps/api/prisma/schema.prisma`
- `apps/worker/src/main.ts`
- `infra/docker-compose.dev.yml`
- `services/ai-model/server.py`

## Mô hình dữ liệu có schema trong repo

- `apps/api/prisma/schema.prisma` → User, UserSettings, TranslationCatalog, UserRole, Organization, OrganizationMember, Opportunity, OpportunityApplication, Conversation, ConversationParticipant, Message, Notification, Document, QuestionSet, Question, PracticeSession, SessionAnswer, AnswerMutation, AiRun, PracticeEvaluation, MediaCapture, CvMatchAssessment, PracticeChatThread, PracticeChatTurn, RefreshToken, AuditLog

## Mẫu route hoặc khai báo handler tại entry point

Đối chiếu auth/router/transport ở các file nguồn; danh sách lấy mẫu, chưa thử gọi mạng.

- `apps/api/src/admin-analytics/admin-analytics.controller.ts` → `admin/analytics` (L12), `overview` (L16), `activity` (L22), `overview/export` (L28), `learners` (L36), `learners/export` (L46), `ai-dataset/export` (L54), `ai-dataset/media-label-queue` (L62), `leaderboard` (L70), `organizations` (L79), `organizations/:id/status` (L85)
- `apps/api/src/admin-analytics/public-leaderboard.controller.ts` → `leaderboard` (L6), `:id` (L15)
- `apps/api/src/audit/audit.controller.ts` → `admin/audit` (L10), `export` (L20)
- `apps/api/src/auth/auth.controller.ts` → `auth` (L9), `register` (L13), `login` (L16), `refresh` (L19), `logout` (L22)
- `apps/api/src/auth/me.controller.ts` → `me` (L9)
- `apps/api/src/documents/documents.controller.ts` → `documents` (L12), `upload-url` (L21), `:id/complete` (L26), `:id` (L31), `:id` (L36)
- `apps/api/src/health/health.controller.ts` → `health` (L9), `live` (L35), `ready` (L41), `worker` (L59)
- `apps/api/src/i18n/i18n.controller.ts` → `i18n` (L9), `catalog` (L13), `admin/i18n` (L22), `catalogs` (L26), `catalogs/:locale` (L29), `catalogs/import` (L32), `catalogs/:locale` (L38)
- `apps/api/src/media/media.controller.ts` → `practice/sessions/:sessionId/media` (L12), `:captureId/complete` (L21)
- `apps/api/src/messaging/messaging.controller.ts` → `conversations` (L12), `:id/messages` (L22), `:id/messages` (L25), `:id/read` (L28)
- `apps/api/src/notifications/notifications.controller.ts` → `notifications` (L10), `:id/read` (L19), `read-all` (L24)
- `apps/api/src/practice/practice.controller.ts` → `practice/sessions` (L14), `:id/coaching` (L24), `:id/chat/messages` (L27), `:id/chat/messages` (L30), `:id/chat` (L35), `:id` (L38), `:id/coaching-summary` (L41), `:id/answers/:questionId` (L46), `:id/complete` (L49), `:id/cancel` (L52), `:id/evaluate` (L55)
- `apps/api/src/profile/profile.controller.ts` → `me` (L12), `settings` (L19), `settings` (L22)
- `apps/api/src/question-sets/question-sets.controller.ts` → `question-sets` (L11), `generate` (L18), `:id` (L24), `:id/publish` (L27)
- `apps/api/src/realtime/realtime.controller.ts` → `realtime` (L11)
- `apps/api/src/recruiter/recruiter.controller.ts` → `recruiter` (L16), `organizations` (L20), `organizations` (L26), `organizations/:id` (L32), `opportunities` (L38), `opportunities` (L44), `opportunities/:id` (L50), `opportunities/:id/publish` (L56), `opportunities/:id/close` (L62), `opportunities/:id/applications` (L68), `applications/:id/status` (L74), `applications/:id/invite` (L80), `opportunities` (L94), `applications/mine` (L103), `:id/apply` (L108), `:id/match-cv` (L113)
