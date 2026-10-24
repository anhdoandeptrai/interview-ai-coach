# Production deployment

The production web portals use separate Vercel projects and share the existing
Cloudflare Worker and D1 database used by the mobile app:

- Admin: `https://admin-interview-ai-coach.vercel.app`
- Recruiter: `https://recruiter-interview-ai-coach.vercel.app`
- API: `https://interview-mobile-edge-api.doanda22.workers.dev/api/v1`

Both web apps call this API directly. Admin endpoints live under `/admin`,
recruiter endpoints under `/recruiter`, and the Worker checks each account role.
The Worker also uses the existing `FILES` KV namespace and `JOBS` queue.

## 1. Deploy the Worker and database schema

Sign in to the Cloudflare account that owns `interview-mobile-edge-api`, then
from `apps/mobile-edge-api` run:

```bash
pnpm exec wrangler d1 migrations apply interview-mobile-demo --remote --config wrangler.jsonc
pnpm exec wrangler deploy --config wrangler.jsonc --keep-vars
```

The web-portal migration is additive: it adds organization, audit and
translation tables plus recruiter links on opportunities and conversations.
It keeps existing learner records and app data. Do not run demo seed scripts
against production.

## 2. Configure and deploy the two Vercel apps

Keep the projects separate with these root directories:

```text
apps/admin-web
apps/recruiter-web
```

Set the matching production variable on each project:

```text
Admin:     VITE_ADMIN_API_URL=https://interview-mobile-edge-api.doanda22.workers.dev/api/v1
Recruiter: VITE_RECRUITER_API_URL=https://interview-mobile-edge-api.doanda22.workers.dev/api/v1
```

Each project is already linked from its app directory. Build with the
production environment, then upload only the Vercel build output:

```bash
cd apps/admin-web
vercel build --prod --yes
vercel deploy --prebuilt --prod --yes --archive=tgz

cd ../recruiter-web
vercel build --prod --yes
vercel deploy --prebuilt --prod --yes --archive=tgz
```

Each app includes `vercel.json` for client-side routes. Local Vite development
uses Wrangler at `http://localhost:8787/api/v1`.

## 3. Provision the first Admin account

There is no seeded Admin account. Bootstrap is available only when a temporary
Cloudflare secret is set and no Admin exists. From the repository root, run
the following in an interactive terminal; the password prompt is masked and
the script sends only the PBKDF2 verifier to the Worker:

```bash
cd apps/mobile-edge-api
ADMIN_BOOTSTRAP_TOKEN="$(openssl rand -hex 32)"
export ADMIN_BOOTSTRAP_TOKEN
trap 'printf "y\n" | npx wrangler secret delete ADMIN_BOOTSTRAP_TOKEN --config wrangler.jsonc >/dev/null 2>&1 || true; unset ADMIN_BOOTSTRAP_TOKEN' EXIT
printf '%s' "$ADMIN_BOOTSTRAP_TOKEN" | npx wrangler secret put ADMIN_BOOTSTRAP_TOKEN --config wrangler.jsonc
node scripts/bootstrap-admin.mjs
```

Enter the Admin email and display name, then choose a new password. A password
of 12 or more characters is recommended; the endpoint requires at least 8.
The endpoint accepts only the first Admin. The shell trap removes the temporary
Cloudflare secret when the script exits.

## 4. Mobile release configuration

`apps/learner/tool/env/production.example.json` points to the same Worker API.
For a release, copy it to `production.json` if needed and build with:

```bash
flutter build apk --dart-define-from-file=tool/env/production.json
flutter build ios --dart-define-from-file=tool/env/production.json
```

Do not put passwords, bootstrap tokens, or other secrets in frontend environment
variables. Web login derives a PBKDF2-HMAC-SHA256 verifier in the browser and
uses the same challenge-response protocol as the mobile client.

## 5. Release checks

Before releasing changes, run the relevant typechecks and builds. Verify both
Vercel domains load, `GET /api/v1/health` returns 200, unauthenticated Admin and
Recruiter routes return 401, and signed-in Admin and Recruiter accounts can
access only their own portal routes. Then verify job posting, applications,
organization moderation, inbox, notifications, analytics and exports against
the production D1 data.

## Release record — 2026-10-17

Migration `0004_ai_telemetry.sql` and the Worker were deployed to production.
Both Vercel production projects were rebuilt and deployed. Smoke checks returned
200 for both portal roots, their client-side routes, Worker health and locale
catalog; unauthenticated Admin and Recruiter routes returned 401. Signed-in
role-based workflows and camera/microphone behavior still need a real account
and physical-device check. The current mobile Android release build uses the
debug signing key, and the iOS bundle identifier is still a placeholder, so
these packages are not ready for Play Store/App Store release.
