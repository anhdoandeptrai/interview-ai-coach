# System test guide

The system test scope follows `docs/wiki/feature-status.md`: Flutter learner app, the Admin and Recruiter web portals, and the production Cloudflare Worker with D1, KV and Queue. The separate NestJS/PostgreSQL/BullMQ backend is excluded.

## Commands

```bash
pnpm test:system
pnpm test:e2e
cd apps/learner && flutter test integration_test -d <android-device-id>
```

`test:system` runs Worker Vitest integration tests, Admin and Recruiter React Testing Library tests, TypeScript checks, and Flutter unit/widget tests. It continues through every suite and exits nonzero if any check fails. `test:e2e` runs mocked portal browser flows and browser flows against a local Worker with isolated D1. The current native acceptance target is Android; the connected Android 16 device run uses mocked HTTP responses. No test command targets the production API or requires Gemini credentials.

## Local test design

- Worker tests use `@cloudflare/vitest-plugin`, Miniflare, D1 migrations, local KV and queue bindings. Password fixtures and uploaded PDF bytes are synthetic.
- Admin and Recruiter component tests mock the API client to exercise login role gates and registration.
- Playwright runs portal sign-in/navigation with mocked APIs and also verifies Admin and Recruiter routes against the local Worker/D1 instance.
- Flutter unit/widget tests use mock HTTP and fake UI callbacks. Android `integration_test` runs use mocked API responses and native camera, microphone and OCR plugins. Speech-to-text requires an actual spoken utterance and is tracked separately from microphone readiness.
- `docs/testing/system-test-cases.json` is the traceability list used to build the post-run report. After the Android acceptance run, it has 54 PASS, 1 BLOCKED (`MOB-SPEECH-01`) and no NOT RUN cases. iOS native acceptance is outside the current requested scope.
