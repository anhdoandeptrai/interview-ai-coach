# Sơ đồ module

Interview AI Coach v2, monorepo có app learner Flutter, cổng React quản trị/recruiter, API NestJS và worker phân tích/AI.

- `apps/` → `admin-web`, `api`, `learner`, `mobile-edge-api`, `recruiter-web`, `worker`
- `packages/` → `ai-provider`, `contracts`, `design-system`, `i18n`, `mobile_ui`
- `services/` → `ai-model`
- `infra/` → `Dockerfile.api`, `Dockerfile.worker`, `cloudflare`, `docker-compose.dev.yml`, `start-api-with-worker.mjs`
- `e2e/` → `portals.spec.ts`, `worker-local.spec.ts`
- `apps/api/src/` → `admin-analytics`, `audit`, `auth`, `config`, `documents`, `health`, `i18n`, `jobs`, `media`, `messaging`, `notifications`, `practice`, `prisma`, `profile`, `question-sets`, `realtime`, `recruiter`

Nguồn đã đối chiếu:

- `README.md`
- `PLAN_V2_BE_FE_MATERIAL.md`
- `apps/api/src/main.ts`
- `apps/api/src/auth/jwt-auth.guard.ts`
- `apps/api/prisma/schema.prisma`
- `apps/worker/src/main.ts`
- `infra/docker-compose.dev.yml`
- `services/ai-model/server.py`
