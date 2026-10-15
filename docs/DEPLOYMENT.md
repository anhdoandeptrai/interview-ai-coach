# Production deployment

This workspace is ready for a split deployment:

- Vercel: `apps/admin-web` and `apps/recruiter-web`.
- Railway, Render or a Docker host: API and worker as separate long-running services.
- Managed PostgreSQL and Redis.
- Supabase Storage or another S3-compatible private bucket for CV and media files.

For a zero-cost research/demo deployment, use the free-mode topology:

- Vercel Hobby for both frontend projects.
- One Render Free Web Service from `render.yaml`.
- Supabase Free for PostgreSQL.
- Upstash Free for Redis/BullMQ.
- Supabase Storage Free for CV and media storage (S3-compatible).
- The Render container starts API and worker together with
  `RUN_EMBEDDED_WORKER=true`.

Free mode is suitable for a thesis demo, not a high-availability launch: the
Render service can sleep and API/worker share one small container.

Vercel should only host the two Vite frontends. The API owns authentication,
signed uploads and REST contracts; the worker owns BullMQ jobs, PDF extraction
and AI evaluation. Do not run the API/worker as Vercel serverless functions.

## 1. Provision infrastructure

Create these production resources before deploying application services:

1. PostgreSQL with automated backups and SSL.
2. Redis with TLS and persistence suitable for BullMQ.
3. A private S3-compatible bucket for documents and media. For the all-free
   topology, use the Supabase project's private Storage bucket.
4. Two HTTPS frontend domains and one HTTPS API domain:

```text
https://admin.<your-domain>
https://recruiter.<your-domain>
https://api.<your-domain>
```

## 2. API environment

Copy `.env.production.example` into the platform's secret manager. Never
commit the filled file. Required values are validated at process startup when
`NODE_ENV=production`; weak JWT secrets and the local seed password are
rejected.

The API must receive:

- `DATABASE_URL`, `REDIS_URL`
- `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`.
  Supabase Storage exposes an S3-compatible endpoint at
  `https://<project-ref>.storage.supabase.co/storage/v1/s3`; enable the S3
  protocol and generate server-only access keys from Storage > Configuration >
  S3. Keep the bucket private.
- `JWT_ACCESS_SECRET` (the refresh token is random, stored hashed and rotated in PostgreSQL)
- `ADMIN_WEB_URL`, `RECRUITER_WEB_URL`, `CORS_ORIGINS`
- AI provider variables when the external AI gateway is enabled

For free mode, use `.env.free.example` as the environment checklist. Do not
use Render's Free PostgreSQL for long-term data: its free database expires
after 30 days and has no backups. Supabase is the intended PostgreSQL and
Storage provider for this topology. This avoids activating a storage service
with usage-based billing while keeping the existing S3 upload adapter.

## 3. Deploy API and worker

### Free mode

Import the repository into Render and select the root `render.yaml`. Render
creates one Docker Web Service. The image builds both API and worker and
starts them together. Add the values from `.env.free.example` in Render's
environment settings, then deploy. The public API URL will be the Render
`onrender.com` URL.

Run the Prisma migration once with the Supabase `DATABASE_URL` before opening
traffic:

```bash
DATABASE_URL="<supabase-production-url>" pnpm --filter @interview/api prisma:deploy
```

### Paid/separate-worker mode

Build from the repository root:

```bash
docker build -f infra/Dockerfile.api -t interview-api .
docker build -f infra/Dockerfile.worker -t interview-worker .
```

Run the migration as a release step before the new API version receives
traffic:

```bash
pnpm --filter @interview/api prisma:deploy
```

Start the services with the same production secrets:

```bash
node apps/api/dist/src/main.js
node apps/worker/dist/main.js
```

The API probes are:

```text
GET /api/v1/health/live
GET /api/v1/health/ready
```

Use `/health/live` for liveness and `/health/ready` for traffic readiness.
Readiness is healthy only when PostgreSQL and Redis respond.

Realtime clients subscribe to `GET /api/v1/realtime/stream` with the same
Bearer access token used by REST. The stream uses Redis pub/sub so events from
the API and the worker reach all API instances. Redis remains required in
production; when a client or proxy sleeps, it reconnects and refetches REST
state, which is the source of truth.

Do not run the demo seed in production. If an initial admin is required,
create it through a one-time protected bootstrap procedure and immediately
replace the password.

## 4. Deploy the web applications

Create two Vercel projects with these root directories:

```text
apps/admin-web
apps/recruiter-web
```

Set the build command to `pnpm build` (or the platform equivalent for the
selected workspace). Point both projects to the existing mobile edge Worker,
using separate API prefixes for the two web applications:

```text
Admin Vercel project:
VITE_ADMIN_API_URL=https://interview-mobile-edge-api.doanda22.workers.dev/web/admin/v1

Recruiter Vercel project:
VITE_RECRUITER_API_URL=https://interview-mobile-edge-api.doanda22.workers.dev/web/recruiter/v1
```

Set each variable only in its matching Vercel project. The Worker forwards both
prefixes to the shared Nest API and leaves the mobile `/api/v1` routes in place.
Configure `WEB_API_ORIGIN` on the Worker to the HTTPS origin of the Nest API
(currently `https://interview-ai-coach-api.onrender.com`). For local
development, each app continues to use `http://localhost:3000/api/v1`.

Deploy or update the existing Worker from the repository root with:

```bash
pnpm --dir apps/mobile-edge-api deploy
```

Each app includes `vercel.json` so client-side routes resolve to `index.html`.
After deployment, put the final Vercel domains into the API's
`ADMIN_WEB_URL`, `RECRUITER_WEB_URL` and `CORS_ORIGINS` values.

## 5. Mobile release configuration

Create a local copy of `apps/learner/tool/env/production.example.json`, replace
the domain, and build with the HTTPS API URL:

```bash
flutter build apk --dart-define-from-file=tool/env/production.json
flutter build ios --dart-define-from-file=tool/env/production.json
```

The release file must not contain `localhost`, `127.0.0.1` or a LAN address.

## 6. Release verification

Run these checks before opening public access:

```bash
pnpm contract:check
pnpm typecheck
pnpm test
pnpm build
cd apps/learner && flutter analyze && flutter test
```

Then verify the real domains:

- Learner login, registration and refresh-token rotation.
- CV upload through the private bucket and document extraction.
- Interview/presentation question generation and camera session.
- Evaluation completion and score history.
- Public leaderboard with profile privacy controls.
- Recruiter job creation, matching, application and invitation.
- Admin analytics, audit log and Excel language import.
- Inbox and notification flow.
- API readiness after restarting API, worker, Redis and PostgreSQL.

## 7. Operational requirements

Before a public launch, add uptime monitoring for liveness/readiness, error
tracking for API/web/mobile, queue-depth alerts, PostgreSQL backups and a
retention policy for raw video/audio. Keep raw media private and require an
explicit learner consent version before analysis.
