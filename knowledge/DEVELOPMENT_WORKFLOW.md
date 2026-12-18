# Quy trình phát triển

Dùng contract OpenAPI trong packages/contracts và test theo package. Dùng pnpm scripts ở root, Flutter commands trong learner, migration/seed theo README. Không chạy infra:reset khi chỉ kiểm tra.

- `package.json` → `pnpm run dev:api`
- `package.json` → `pnpm run dev:worker`
- `package.json` → `pnpm run dev:admin`
- `package.json` → `pnpm run dev:recruiter`
- `package.json` → `pnpm run build`
- `package.json` → `pnpm run lint`
- `package.json` → `pnpm run typecheck`
- `package.json` → `pnpm run test`
- `package.json` → `pnpm run test:system`
- `package.json` → `pnpm run test:e2e`
- `package.json` → `pnpm run test:system:device`
- `package.json` → `pnpm run migration:dry-run`
- `package.json` → `pnpm run ai:train:baseline`
- `package.json` → `pnpm run ai:validate:dataset`
- `package.json` → `pnpm run ai:import:public-datasets`
- `package.json` → `pnpm run ai:train:ravdess`
- `package.json` → `pnpm run infra:up`
- `package.json` → `pnpm run infra:down`
- `package.json` → `pnpm run infra:status`
- `package.json` → `pnpm run infra:logs`
- `package.json` → `pnpm run infra:e2e`
- `package.json` → `pnpm run infra:reset`
- `package.json` → `pnpm run contract:check`
- `package.json` → `pnpm run demo:record`
- `apps/admin-web/package.json` → `pnpm run dev`
- `apps/admin-web/package.json` → `pnpm run build`
- `apps/admin-web/package.json` → `pnpm run lint`
- `apps/admin-web/package.json` → `pnpm run typecheck`
- `apps/admin-web/package.json` → `pnpm run test`
- `apps/api/package.json` → `pnpm run build`
- `apps/api/package.json` → `pnpm run dev`
- `apps/api/package.json` → `pnpm run start`
- `apps/api/package.json` → `pnpm run lint`
- `apps/api/package.json` → `pnpm run typecheck`
- `apps/api/package.json` → `pnpm run test`
- `apps/api/package.json` → `pnpm run test:e2e`
- `apps/api/package.json` → `pnpm run prisma:generate`
- `apps/api/package.json` → `pnpm run prisma:validate`
- `apps/api/package.json` → `pnpm run prisma:migrate`
- `apps/api/package.json` → `pnpm run prisma:deploy`
- `apps/api/package.json` → `pnpm run db:seed`
- `apps/mobile-edge-api/package.json` → `pnpm run dev`
- `apps/mobile-edge-api/package.json` → `pnpm run deploy`
- `apps/mobile-edge-api/package.json` → `pnpm run typecheck`
- `apps/mobile-edge-api/package.json` → `pnpm run test`
- `apps/mobile-edge-api/package.json` → `pnpm run db:local:migrate`
- `apps/mobile-edge-api/package.json` → `pnpm run db:remote:migrate`
- `apps/mobile-edge-api/package.json` → `pnpm run db:remote:seed`
- `apps/recruiter-web/package.json` → `pnpm run dev`
- `apps/recruiter-web/package.json` → `pnpm run build`
- `apps/recruiter-web/package.json` → `pnpm run lint`
- `apps/recruiter-web/package.json` → `pnpm run typecheck`
- `apps/recruiter-web/package.json` → `pnpm run test`
- `apps/worker/package.json` → `pnpm run dev`
- `apps/worker/package.json` → `pnpm run build`
- `apps/worker/package.json` → `pnpm run lint`
- `apps/worker/package.json` → `pnpm run typecheck`
- `apps/worker/package.json` → `pnpm run test`
- `packages/ai-provider/package.json` → `pnpm run build`
- `packages/ai-provider/package.json` → `pnpm run lint`
- `packages/ai-provider/package.json` → `pnpm run typecheck`
- `apps/learner/pubspec.yaml` → từ thư mục chứa tệp, điểm vào Flutter chuẩn là `flutter pub get`, `flutter analyze`, `flutter test` và `flutter build apk`. Đối chiếu flavor, signing và CI trong repo trước khi chạy.

Điểm vào CI và kiểm thử hiện hữu: `.github/workflows`, `playwright.config.ts`


Nguồn đã đối chiếu:

- `README.md`
- `PLAN_V2_BE_FE_MATERIAL.md`
- `apps/api/src/main.ts`
- `apps/api/src/auth/jwt-auth.guard.ts`
- `apps/api/prisma/schema.prisma`
- `apps/worker/src/main.ts`
- `infra/docker-compose.dev.yml`
- `services/ai-model/server.py`
