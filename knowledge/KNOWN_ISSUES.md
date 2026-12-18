# Điểm cần lưu ý

PLAN_V2_BE_FE_MATERIAL.md ghi media voice/non-verbal fail-closed khi chưa đủ dữ liệu. README ghi checkpoint kiểm chứng trước đây; lần migration không chạy lại test hoặc train.

Nguồn đã đối chiếu:

- `README.md`
- `PLAN_V2_BE_FE_MATERIAL.md`
- `apps/api/src/main.ts`
- `apps/api/src/auth/jwt-auth.guard.ts`
- `apps/api/prisma/schema.prisma`
- `apps/worker/src/main.ts`
- `infra/docker-compose.dev.yml`
- `services/ai-model/server.py`
