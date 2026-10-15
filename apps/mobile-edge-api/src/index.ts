import { Hono, type Context } from 'hono';
import { cors } from 'hono/cors';
import { createMiddleware } from 'hono/factory';
import { addEvent, base64Url, bool, fromBase64Url, id, nowIso, randomToken, readJson, sha256, type AppEnv, type Bindings, type MobileJob } from './shared';
import { processJob } from './jobs';

const app = new Hono<AppEnv>();
const api = new Hono<AppEnv>();
const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;
const FILE_TTL_SECONDS = 30 * 24 * 60 * 60;
const PASSWORD_ITERATIONS = 600_000;

type UserRow = { id: string; email: string; display_name: string; phone: string | null; bio: string | null; roles_json: string };
type AuthSessionRow = { user_id: string; kind: string; expires_at: string; revoked_at: string | null };
type DocumentRow = { id: string; owner_id: string; kind: string; object_key: string; filename: string; mime: string; size: number; sha256: string | null; extraction_status: string; extracted_text: string | null; created_at: string };
type QuestionSetRow = { id: string; owner_id: string; document_id: string | null; title: string; mode: string; language: string; duration_seconds: number; status: string; generation_error: string | null; created_at: string };
type PracticeSessionRow = { id: string; owner_id: string; question_set_id: string; status: string; current_question_order: number; started_at: string; completed_at: string | null; coaching_summary_json: string | null; coaching_status: string; feature_set_version: string | null; device_model_version: string | null };

function fail(c: any, status: 400 | 401 | 403 | 404 | 409 | 413 | 429 | 500, message: string) {
  return c.json({ message }, status);
}

function userJson(user: UserRow) {
  return { id: user.id, email: user.email, displayName: user.display_name, phone: user.phone, bio: user.bio, roles: readJson<string[]>(user.roles_json, ['LEARNER']) };
}

function parseBool(value: unknown, fallback = false): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function settingJson(row: Record<string, unknown>) {
  return {
    theme: row.theme ?? 'SYSTEM', notificationsEnabled: bool(row.notifications_enabled as number),
    defaultDurationSeconds: Number(row.default_duration_seconds ?? 900), publicEmail: bool(row.public_email as number),
    publicBio: bool(row.public_bio as number), publicCv: bool(row.public_cv as number),
    allowRecruiterMessages: bool(row.allow_recruiter_messages as number), researchDataConsent: bool(row.research_data_consent as number),
    researchConsentVersion: row.research_consent_version ?? null, researchConsentedAt: row.research_consented_at ?? null,
    geminiTextConsent: bool(row.gemini_text_consent as number), geminiTextConsentVersion: row.gemini_text_consent_version ?? null,
    geminiTextConsentedAt: row.gemini_text_consented_at ?? null, facialScoringConsent: bool(row.facial_scoring_consent as number),
    facialScoringConsentVersion: row.facial_scoring_consent_version ?? null, facialScoringConsentedAt: row.facial_scoring_consented_at ?? null,
  };
}

async function readBody(c: any): Promise<Record<string, any>> {
  try { return await c.req.json(); } catch { return {}; }
}

async function enqueue(env: Bindings, job: MobileJob): Promise<void> {
  try {
    await env.JOBS.send(job);
  } catch {
    // Local fallback keeps `wrangler dev` useful; remote job consumers process normally.
    await processJob(env, job);
  }
}

const requireUser = createMiddleware<AppEnv>(async (c, next) => {
  const authorization = c.req.header('Authorization') ?? '';
  const accessToken = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
  if (!accessToken) return fail(c, 401, 'Unauthorized');
  const tokenHash = await sha256(accessToken);
  const session = await c.env.DB.prepare("SELECT user_id, kind, expires_at, revoked_at FROM sessions WHERE token_hash = ? AND kind = 'ACCESS'")
    .bind(tokenHash).first<AuthSessionRow>();
  if (!session || session.revoked_at || session.expires_at <= nowIso()) return fail(c, 401, 'Session expired. Please sign in again.');
  const user = await c.env.DB.prepare('SELECT id, email, display_name FROM users WHERE id = ?').bind(session.user_id)
    .first<{ id: string; email: string; display_name: string }>();
  if (!user) return fail(c, 401, 'Unauthorized');
  c.set('userId', user.id);
  c.set('userEmail', user.email);
  c.set('displayName', user.display_name);
  await next();
});

async function issueSession(db: D1Database, user: UserRow) {
  const accessToken = randomToken();
  const refreshToken = randomToken();
  const now = nowIso();
  const accessExpiry = new Date(Date.now() + 30 * 60_000).toISOString();
  const refreshExpiry = new Date(Date.now() + 30 * 24 * 60 * 60_000).toISOString();
  await db.batch([
    db.prepare("INSERT INTO sessions(token_hash, user_id, kind, expires_at, created_at) VALUES (?, ?, 'ACCESS', ?, ?)").bind(await sha256(accessToken), user.id, accessExpiry, now),
    db.prepare("INSERT INTO sessions(token_hash, user_id, kind, expires_at, created_at) VALUES (?, ?, 'REFRESH', ?, ?)").bind(await sha256(refreshToken), user.id, refreshExpiry, now),
  ]);
  return { accessToken, refreshToken, user: userJson(user) };
}

app.use('*', cors({ origin: '*', allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'], allowHeaders: ['Authorization', 'Content-Type', 'Accept'], maxAge: 86400 }));
app.get('/', (c) => c.json({ name: 'Interview Mobile API', status: 'ok', mode: 'local-v1' }));
app.get('/health', (c) => c.json({ status: 'ok', service: 'interview-mobile-edge-api' }));

function webApiProxy(prefix: string) {
  return async (c: Context<AppEnv>): Promise<Response> => {
    let backendOrigin: URL;
    try {
      backendOrigin = new URL(c.env.WEB_API_ORIGIN);
      if (backendOrigin.protocol !== 'https:' || backendOrigin.username || backendOrigin.password) throw new Error('Invalid backend origin');
    } catch {
      return c.json({ message: 'Backend API is not configured.' }, 503);
    }

    const incomingUrl = new URL(c.req.url);
    const suffix = incomingUrl.pathname.slice(prefix.length) || '/';
    const upstreamUrl = new URL(`${backendOrigin.origin}/api/v1${suffix.startsWith('/') ? suffix : `/${suffix}`}`);
    upstreamUrl.search = incomingUrl.search;

    const headers = new Headers(c.req.raw.headers);
    for (const name of [
      'host', 'origin', 'cookie', 'content-length', 'connection', 'keep-alive',
      'proxy-authenticate', 'proxy-authorization', 'te', 'trailer', 'transfer-encoding', 'upgrade',
      'x-forwarded-host', 'x-forwarded-proto', 'x-forwarded-port', 'x-real-ip',
    ]) headers.delete(name);

    const method = c.req.method.toUpperCase();
    try {
      const upstreamResponse = await fetch(upstreamUrl, {
        method,
        headers,
        body: method === 'GET' || method === 'HEAD' ? undefined : c.req.raw.body,
        redirect: 'manual',
        cache: 'no-store',
        signal: AbortSignal.timeout(30_000),
      });
      const responseHeaders = new Headers(upstreamResponse.headers);
      for (const name of [
        'access-control-allow-origin', 'access-control-allow-credentials', 'access-control-allow-methods',
        'access-control-allow-headers', 'access-control-expose-headers', 'access-control-max-age',
        'content-length', 'connection', 'transfer-encoding',
      ]) responseHeaders.delete(name);
      return new Response(upstreamResponse.body, {
        status: upstreamResponse.status,
        statusText: upstreamResponse.statusText,
        headers: responseHeaders,
      });
    } catch (error) {
      const timedOut = error instanceof Error && error.name === 'TimeoutError';
      console.error('Web API upstream request failed', { app: prefix, timedOut });
      return c.json({ message: timedOut ? 'Backend API timed out.' : 'Backend API is temporarily unavailable.' }, timedOut ? 504 : 502);
    }
  };
}

const adminWebApi = webApiProxy('/web/admin/v1');
const recruiterWebApi = webApiProxy('/web/recruiter/v1');
app.all('/web/admin/v1', adminWebApi);
app.all('/web/admin/v1/*', adminWebApi);
app.all('/web/recruiter/v1', recruiterWebApi);
app.all('/web/recruiter/v1/*', recruiterWebApi);

api.post('/auth/register', async (c) => {
  const body = await readBody(c);
  const email = String(body.email ?? '').trim().toLowerCase();
  const displayName = String(body.displayName ?? '').trim();
  const salt = String(body.salt ?? '');
  const verifier = String(body.verifier ?? '');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(email) || displayName.length < 2 || displayName.length > 100) return fail(c, 400, 'Email or display name is invalid');
  if (fromBase64UrlSafe(salt).length < 16 || fromBase64UrlSafe(verifier).length !== 32) return fail(c, 400, 'Password proof is invalid');
  const exists = await c.env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(email).first<{ id: string }>();
  if (exists) return fail(c, 409, 'An account with this email already exists');
  const now = nowIso();
  const userId = id();
  try {
    await c.env.DB.batch([
      c.env.DB.prepare('INSERT INTO users(id, email, display_name, roles_json, password_salt, password_verifier, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').bind(userId, email, displayName, '["LEARNER"]', salt, verifier, now, now),
      c.env.DB.prepare('INSERT INTO user_settings(user_id, updated_at) VALUES (?, ?)').bind(userId, now),
      c.env.DB.prepare('INSERT INTO notifications(id, user_id, type, title, body, data_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(id(), userId, 'WELCOME', 'Welcome to Interview Coach', 'Your demo learner account is ready.', '{}', now),
    ]);
    return c.json({ id: userId, email, displayName, roles: ['LEARNER'] }, 201);
  } catch (error) {
    if (String(error).toLowerCase().includes('unique')) return fail(c, 409, 'An account with this email already exists');
    throw error;
  }
});

api.post('/auth/challenge', async (c) => {
  const body = await readBody(c);
  const email = String(body.email ?? '').trim().toLowerCase();
  if (!email) return fail(c, 400, 'Email is required');
  const db = c.env.DB;
  const user = await db.prepare('SELECT id, password_salt FROM users WHERE email = ?').bind(email)
    .first<{ id: string; password_salt: string }>();
  const challengeId = id();
  const nonce = randomToken(32);
  const salt = user?.password_salt ?? randomToken(16);
  const expiresAt = new Date(Date.now() + 5 * 60_000).toISOString();
  await db.batch([
    db.prepare('DELETE FROM auth_challenges WHERE email = ?').bind(email),
    db.prepare('INSERT INTO auth_challenges(id, email, nonce, salt, expires_at) VALUES (?, ?, ?, ?, ?)').bind(challengeId, email, nonce, salt, expiresAt),
  ]);
  return c.json({ challengeId, nonce, salt, iterations: PASSWORD_ITERATIONS, expiresIn: 300 });
});

api.post('/auth/login', async (c) => {
  const body = await readBody(c);
  const email = String(body.email ?? '').trim().toLowerCase();
  const challengeId = String(body.challengeId ?? '');
  const proof = String(body.proof ?? '');
  const challenge = await c.env.DB.prepare('SELECT id, email, nonce, expires_at, attempts FROM auth_challenges WHERE id = ? AND email = ?')
    .bind(challengeId, email).first<{ id: string; email: string; nonce: string; expires_at: string; attempts: number }>();
  if (!challenge || challenge.expires_at <= nowIso() || challenge.attempts >= 5) return fail(c, 401, 'Email or password is incorrect');
  const user = await c.env.DB.prepare('SELECT id, email, display_name, phone, bio, roles_json, password_verifier FROM users WHERE email = ?')
    .bind(email).first<UserRow & { password_verifier: string }>();
  await c.env.DB.prepare('UPDATE auth_challenges SET attempts = attempts + 1 WHERE id = ?').bind(challenge.id).run();
  if (!user) return fail(c, 401, 'Email or password is incorrect');
  const expected = await hmacProof(user.password_verifier, `${challenge.id}.${challenge.nonce}.${email}`);
  if (!constantTimeEqual(expected, proof)) return fail(c, 401, 'Email or password is incorrect');
  await c.env.DB.prepare('DELETE FROM auth_challenges WHERE id = ?').bind(challenge.id).run();
  return c.json(await issueSession(c.env.DB, user));
});

api.post('/auth/refresh', async (c) => {
  const body = await readBody(c);
  const refreshToken = String(body.refreshToken ?? '');
  if (!refreshToken) return fail(c, 401, 'Session expired. Please sign in again.');
  const tokenHash = await sha256(refreshToken);
  const row = await c.env.DB.prepare("SELECT user_id, kind, expires_at, revoked_at FROM sessions WHERE token_hash = ? AND kind = 'REFRESH'")
    .bind(tokenHash).first<AuthSessionRow>();
  if (!row || row.revoked_at || row.expires_at <= nowIso()) return fail(c, 401, 'Session expired. Please sign in again.');
  const user = await c.env.DB.prepare('SELECT id, email, display_name, phone, bio, roles_json FROM users WHERE id = ?').bind(row.user_id).first<UserRow>();
  if (!user) return fail(c, 401, 'Session expired. Please sign in again.');
  const session = await issueSession(c.env.DB, user);
  await c.env.DB.prepare('UPDATE sessions SET revoked_at = ? WHERE token_hash = ?').bind(nowIso(), tokenHash).run();
  return c.json(session);
});

api.post('/auth/logout', async (c) => {
  const body = await readBody(c);
  const refreshToken = String(body.refreshToken ?? '');
  if (refreshToken) await c.env.DB.prepare('UPDATE sessions SET revoked_at = ? WHERE token_hash = ?').bind(nowIso(), await sha256(refreshToken)).run();
  const header = c.req.header('Authorization') ?? '';
  if (header.startsWith('Bearer ')) await c.env.DB.prepare('UPDATE sessions SET revoked_at = ? WHERE token_hash = ?').bind(nowIso(), await sha256(header.slice(7))).run();
  return c.json({ ok: true });
});

api.get('/i18n/catalog', async (c) => {
  const locale = c.req.query('locale') === 'en' ? 'en' : 'vi';
  const entries = locale === 'vi'
    ? { 'app-title': 'Interview Coach', 'practice': 'Luyện tập', 'opportunities': 'Cơ hội', 'profile': 'Hồ sơ', 'notifications': 'Thông báo' }
    : { 'app-title': 'Interview Coach', 'practice': 'Practice', 'opportunities': 'Opportunities', 'profile': 'Profile', 'notifications': 'Notifications' };
  return c.json({ locale, version: 1, entries });
});

api.use('*', requireUser);

api.get('/me', async (c) => {
  const user = await c.env.DB.prepare('SELECT id, email, display_name, phone, bio, roles_json FROM users WHERE id = ?').bind(c.get('userId')).first<UserRow>();
  return user ? c.json(userJson(user)) : fail(c, 404, 'Learner not found');
});

api.patch('/me', async (c) => {
  const body = await readBody(c);
  const current = await c.env.DB.prepare('SELECT id, email, display_name, phone, bio, roles_json FROM users WHERE id = ?').bind(c.get('userId')).first<UserRow>();
  if (!current) return fail(c, 404, 'Learner not found');
  const displayName = body.displayName === undefined ? current.display_name : String(body.displayName).trim();
  if (displayName.length < 2 || displayName.length > 100) return fail(c, 400, 'Display name must contain between 2 and 100 characters');
  const phone = body.phone === undefined ? current.phone : body.phone === null ? null : String(body.phone).slice(0, 40);
  const bio = body.bio === undefined ? current.bio : body.bio === null ? null : String(body.bio).slice(0, 2000);
  await c.env.DB.prepare('UPDATE users SET display_name = ?, phone = ?, bio = ?, updated_at = ? WHERE id = ?').bind(displayName, phone, bio, nowIso(), current.id).run();
  return c.json({ ...userJson(current), displayName, phone, bio });
});

api.get('/me/settings', async (c) => {
  const row = await c.env.DB.prepare('SELECT * FROM user_settings WHERE user_id = ?').bind(c.get('userId')).first<Record<string, unknown>>();
  return c.json(settingJson(row ?? {}));
});

api.patch('/me/settings', async (c) => {
  const body = await readBody(c);
  const userId = c.get('userId');
  const existing = await c.env.DB.prepare('SELECT * FROM user_settings WHERE user_id = ?').bind(userId).first<Record<string, unknown>>();
  const row = existing ?? {};
  const now = nowIso();
  const fields = [
    ['publicEmail', 'public_email'], ['publicBio', 'public_bio'], ['publicCv', 'public_cv'],
    ['allowRecruiterMessages', 'allow_recruiter_messages'], ['researchDataConsent', 'research_data_consent'],
    ['geminiTextConsent', 'gemini_text_consent'], ['facialScoringConsent', 'facial_scoring_consent'],
  ] as const;
  const updates = fields.map(([apiKey, column]) => body[apiKey] === undefined ? Number(row[column] ?? (column.startsWith('public_') || column === 'allow_recruiter_messages' ? 1 : 0)) : Number(parseBool(body[apiKey])));
  const consentUpdates = [
    body.researchDataConsent === undefined ? row.research_consented_at ?? null : body.researchDataConsent ? now : null,
    body.geminiTextConsent === undefined ? row.gemini_text_consented_at ?? null : body.geminiTextConsent ? now : null,
    body.facialScoringConsent === undefined ? row.facial_scoring_consented_at ?? null : body.facialScoringConsent ? now : null,
  ];
  await c.env.DB.prepare(`INSERT INTO user_settings(user_id, public_email, public_bio, public_cv, allow_recruiter_messages, research_data_consent, gemini_text_consent, facial_scoring_consent, research_consent_version, research_consented_at, gemini_text_consent_version, gemini_text_consented_at, facial_scoring_consent_version, facial_scoring_consented_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id) DO UPDATE SET public_email=excluded.public_email, public_bio=excluded.public_bio, public_cv=excluded.public_cv, allow_recruiter_messages=excluded.allow_recruiter_messages, research_data_consent=excluded.research_data_consent, gemini_text_consent=excluded.gemini_text_consent, facial_scoring_consent=excluded.facial_scoring_consent, research_consent_version=excluded.research_consent_version, research_consented_at=excluded.research_consented_at, gemini_text_consent_version=excluded.gemini_text_consent_version, gemini_text_consented_at=excluded.gemini_text_consented_at, facial_scoring_consent_version=excluded.facial_scoring_consent_version, facial_scoring_consented_at=excluded.facial_scoring_consented_at, updated_at=excluded.updated_at`)
    .bind(userId, ...updates, body.researchDataConsent === true ? 'research.v1' : row.research_consent_version ?? null, consentUpdates[0], body.geminiTextConsent === true ? 'gemini-text.v1' : row.gemini_text_consent_version ?? null, consentUpdates[1], body.facialScoringConsent === true ? 'facial-scoring.v1' : row.facial_scoring_consent_version ?? null, consentUpdates[2], now).run();
  const saved = await c.env.DB.prepare('SELECT * FROM user_settings WHERE user_id = ?').bind(userId).first<Record<string, unknown>>();
  return c.json(settingJson(saved ?? {}));
});

api.get('/documents', async (c) => {
  const rows = await c.env.DB.prepare('SELECT * FROM documents WHERE owner_id = ? ORDER BY created_at DESC LIMIT 50').bind(c.get('userId')).all<DocumentRow>();
  return c.json(rows.results.map(documentJson));
});

api.post('/documents/upload-url', async (c) => {
  const body = await readBody(c);
  const filename = String(body.filename ?? 'document.pdf').slice(0, 255);
  const mime = String(body.mime ?? 'application/pdf');
  const size = Number(body.size ?? 0);
  if (mime !== 'application/pdf' || size < 1 || size > MAX_UPLOAD_BYTES) return fail(c, 413, 'PDF must be between 1 byte and 20 MiB');
  const documentId = id();
  const objectKey = `documents/${c.get('userId')}/${documentId}`;
  const uploadToken = randomToken();
  const expiresAt = new Date(Date.now() + 15 * 60_000).toISOString();
  const now = nowIso();
  await c.env.DB.batch([
    c.env.DB.prepare('INSERT INTO documents(id, owner_id, kind, object_key, filename, mime, size, extraction_status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').bind(documentId, c.get('userId'), String(body.kind ?? 'CV'), objectKey, filename, mime, size, 'UPLOADING', now, now),
    c.env.DB.prepare("INSERT INTO upload_tokens(id, owner_id, object_key, target_kind, expected_size, mime, token_hash, expires_at) VALUES (?, ?, ?, 'DOCUMENT', ?, ?, ?, ?)").bind(documentId, c.get('userId'), objectKey, size, mime, await sha256(uploadToken), expiresAt),
  ]);
  return c.json({ documentId, uploadUrl: makeUploadUrl(c.req.url, documentId, uploadToken) }, 201);
});

api.get('/documents/:id', async (c) => {
  const row = await c.env.DB.prepare('SELECT * FROM documents WHERE id = ? AND owner_id = ?').bind(c.req.param('id'), c.get('userId')).first<DocumentRow>();
  return row ? c.json(documentJson(row)) : fail(c, 404, 'Document not found');
});

api.post('/documents/:id/complete', async (c) => {
  const documentId = c.req.param('id');
  const row = await c.env.DB.prepare('SELECT * FROM documents WHERE id = ? AND owner_id = ?').bind(documentId, c.get('userId')).first<DocumentRow>();
  if (!row) return fail(c, 404, 'Document not found');
  const object = await c.env.FILES.get(row.object_key, 'arrayBuffer');
  if (!object) return fail(c, 409, 'Upload the PDF before completing the document');
  const body = await readBody(c);
  const extractedText = String(body.extractedText ?? '').replace(/\u0000/gu, '').trim().slice(0, 200_000);
  if (extractedText.length < 10) return fail(c, 400, 'This PDF has no extractable text. Please choose a text-based PDF.');
  const digest = base64Url(new Uint8Array(await crypto.subtle.digest('SHA-256', object)));
  await c.env.DB.prepare("UPDATE documents SET extraction_status = 'READY', extracted_text = ?, sha256 = ?, updated_at = ? WHERE id = ? AND owner_id = ?")
    .bind(extractedText, digest, nowIso(), documentId, c.get('userId')).run();
  await addEvent(c.env.DB, c.get('userId'), 'document.ready', { documentId });
  const updated = await c.env.DB.prepare('SELECT * FROM documents WHERE id = ?').bind(documentId).first<DocumentRow>();
  return c.json(documentJson(updated!));
});

function fromBase64UrlSafe(value: string): Uint8Array {
  try { return fromBase64Url(value); } catch { return new Uint8Array(); }
}

function constantTimeEqual(left: string, right: string): boolean {
  if (left.length !== right.length) return false;
  let result = 0;
  for (let i = 0; i < left.length; i += 1) result |= left.charCodeAt(i) ^ right.charCodeAt(i);
  return result === 0;
}

async function hmacProof(verifier: string, message: string): Promise<string> {
  const bytes = fromBase64Url(verifier);
  const keyBytes = new ArrayBuffer(bytes.length);
  new Uint8Array(keyBytes).set(bytes);
  const messageBytes = new TextEncoder().encode(message);
  const messageBuffer = new ArrayBuffer(messageBytes.length);
  new Uint8Array(messageBuffer).set(messageBytes);
  const key = await crypto.subtle.importKey('raw', keyBytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const signature = await crypto.subtle.sign('HMAC', key, messageBuffer);
  return base64Url(new Uint8Array(signature));
}

function documentJson(row: DocumentRow) {
  return { id: row.id, filename: row.filename, mime: row.mime, size: row.size, kind: row.kind, sha256: row.sha256, extractionStatus: row.extraction_status, extractedText: row.extracted_text, createdAt: row.created_at };
}

function makeUploadUrl(requestUrl: string, uploadId: string, token: string): string {
  const url = new URL(`/api/v1/uploads/${encodeURIComponent(uploadId)}`, requestUrl);
  url.searchParams.set('token', token);
  return url.toString();
}

app.put('/api/v1/uploads/:id', async (c) => {
  const uploadId = c.req.param('id');
  const token = c.req.query('token') ?? '';
  if (!token) return fail(c, 401, 'Upload token is missing');
  const upload = await c.env.DB.prepare('SELECT id, owner_id, object_key, target_kind, expected_size, mime, token_hash, expires_at, used_at FROM upload_tokens WHERE id = ?')
    .bind(uploadId).first<{ id: string; owner_id: string; object_key: string; target_kind: string; expected_size: number; mime: string; token_hash: string; expires_at: string; used_at: string | null }>();
  if (!upload || upload.used_at || upload.expires_at <= nowIso() || !constantTimeEqual(upload.token_hash, await sha256(token))) return fail(c, 401, 'Upload link expired. Request a new upload link.');
  const declaredSize = Number(c.req.header('Content-Length') ?? 0);
  if (declaredSize > MAX_UPLOAD_BYTES) return fail(c, 413, 'File exceeds the 20 MiB upload limit');
  const bytes = await c.req.arrayBuffer();
  if (bytes.byteLength !== upload.expected_size || bytes.byteLength > MAX_UPLOAD_BYTES) return fail(c, 413, 'Uploaded file size does not match the requested size');
  const contentType = (c.req.header('Content-Type') ?? '').split(';')[0].trim();
  if (contentType && contentType !== upload.mime) return fail(c, 400, 'Uploaded file type does not match the requested type');
  await c.env.FILES.put(upload.object_key, bytes, { expirationTtl: FILE_TTL_SECONDS, metadata: { ownerId: upload.owner_id, uploadId } });
  const now = nowIso();
  if (upload.target_kind === 'DOCUMENT') {
    await c.env.DB.batch([
      c.env.DB.prepare("UPDATE documents SET extraction_status = 'UPLOADED', updated_at = ? WHERE id = ? AND owner_id = ?").bind(now, upload.id, upload.owner_id),
      c.env.DB.prepare('UPDATE upload_tokens SET used_at = ? WHERE id = ?').bind(now, upload.id),
    ]);
  } else {
    await c.env.DB.batch([
      c.env.DB.prepare("UPDATE media_captures SET status = 'UPLOADED', updated_at = ? WHERE id = ? AND owner_id = ?").bind(now, upload.id, upload.owner_id),
      c.env.DB.prepare('UPDATE upload_tokens SET used_at = ? WHERE id = ?').bind(now, upload.id),
    ]);
  }
  return c.json({ ok: true });
});

async function questionSetJson(db: D1Database, row: QuestionSetRow) {
  const questions = await db.prepare('SELECT id, prompt, category, difficulty, question_order, source_page, source_section FROM questions WHERE question_set_id = ? ORDER BY question_order').bind(row.id).all<Record<string, unknown>>();
  return {
    id: row.id, title: row.title, status: row.status, mode: row.mode, language: row.language,
    durationSeconds: row.duration_seconds, generationError: row.generation_error,
    questions: questions.results.map((question) => ({ id: question.id, prompt: question.prompt, category: question.category, difficulty: question.difficulty, order: question.question_order, sourcePage: question.source_page, sourceSection: question.source_section })),
  };
}

async function getQuestionSet(db: D1Database, ownerId: string, questionSetId: string) {
  const row = await db.prepare('SELECT * FROM question_sets WHERE id = ? AND owner_id = ?').bind(questionSetId, ownerId).first<QuestionSetRow>();
  return row ? questionSetJson(db, row) : null;
}

async function getPracticeSession(db: D1Database, ownerId: string, sessionId: string) {
  const session = await db.prepare('SELECT * FROM practice_sessions WHERE id = ? AND owner_id = ?').bind(sessionId, ownerId).first<PracticeSessionRow>();
  if (!session) return null;
  const [questionSet, answers, evaluation] = await Promise.all([
    getQuestionSet(db, ownerId, session.question_set_id),
    db.prepare('SELECT id, question_id, response, revision, answered_at FROM session_answers WHERE session_id = ? ORDER BY answered_at').bind(session.id).all<Record<string, unknown>>(),
    db.prepare('SELECT id, status, score, feedback_json, completed_at FROM practice_evaluations WHERE session_id = ?').bind(session.id).first<{ id: string; status: string; score: number | null; feedback_json: string | null; completed_at: string | null }>(),
  ]);
  if (!questionSet) return null;
  const media = await db.prepare('SELECT id, modality, status, analysis_json, created_at FROM media_captures WHERE session_id = ? ORDER BY created_at DESC').bind(session.id).all<Record<string, unknown>>();
  return {
    id: session.id, ownerId, questionSetId: session.question_set_id, status: session.status,
    currentQuestionOrder: session.current_question_order, startedAt: session.started_at,
    createdAt: session.started_at, completedAt: session.completed_at,
    coachingSummary: readJson<Record<string, unknown> | null>(session.coaching_summary_json, null),
    coachingStatus: session.coaching_status, featureSetVersion: session.feature_set_version,
    deviceModelVersion: session.device_model_version, questionSet,
    answers: answers.results.map((answer) => ({ id: answer.id, questionId: answer.question_id, response: answer.response, revision: answer.revision, answeredAt: answer.answered_at })),
    evaluation: evaluation ? { id: evaluation.id, status: evaluation.status, score: evaluation.score, feedback: readJson<Record<string, unknown> | null>(evaluation.feedback_json, null), completedAt: evaluation.completed_at } : null,
    mediaCaptures: media.results.map((capture) => ({ id: capture.id, modality: capture.modality, status: capture.status, analysis: readJson<Record<string, unknown> | null>(capture.analysis_json as string | null, null), createdAt: capture.created_at })),
    aiRuns: [],
  };
}

api.post('/question-sets/generate', async (c) => {
  const body = await readBody(c);
  const ownerId = c.get('userId');
  const documentId = String(body.documentId ?? '');
  const document = await c.env.DB.prepare("SELECT id FROM documents WHERE id = ? AND owner_id = ? AND extraction_status = 'READY'").bind(documentId, ownerId).first<{ id: string }>();
  if (!document) return fail(c, 400, 'A ready PDF is required before generating questions');
  const questionSetId = id();
  const now = nowIso();
  const count = Math.max(1, Math.min(20, Number(body.questionCount ?? 5)));
  await c.env.DB.prepare('INSERT INTO question_sets(id, owner_id, document_id, title, mode, language, duration_seconds, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(questionSetId, ownerId, documentId, String(body.title ?? 'Practice session').slice(0, 160), body.mode === 'PRESENTATION' ? 'PRESENTATION' : 'INTERVIEW', body.language === 'en' ? 'en' : 'vi', Math.max(60, Math.min(7200, Number(body.durationSeconds ?? 900))), 'GENERATING', now, now).run();
  await enqueue(c.env, { type: 'generate_questions', ownerId, questionSetId, questionCount: count });
  const questionSet = await getQuestionSet(c.env.DB, ownerId, questionSetId);
  return c.json(questionSet, 202);
});

api.get('/question-sets', async (c) => {
  const rows = await c.env.DB.prepare('SELECT * FROM question_sets WHERE owner_id = ? ORDER BY created_at DESC LIMIT 30').bind(c.get('userId')).all<QuestionSetRow>();
  return c.json(await Promise.all(rows.results.map((row) => questionSetJson(c.env.DB, row))));
});

api.get('/question-sets/:id', async (c) => {
  const value = await getQuestionSet(c.env.DB, c.get('userId'), c.req.param('id'));
  return value ? c.json(value) : fail(c, 404, 'Question set not found');
});

api.post('/question-sets/:id/publish', async (c) => {
  const questionSetId = c.req.param('id');
  const ownerId = c.get('userId');
  const current = await c.env.DB.prepare('SELECT id, status FROM question_sets WHERE id = ? AND owner_id = ?').bind(questionSetId, ownerId).first<{ id: string; status: string }>();
  if (!current) return fail(c, 404, 'Question set not found');
  if (current.status !== 'READY' && current.status !== 'PUBLISHED') return fail(c, 409, 'Question generation has not finished');
  await c.env.DB.prepare("UPDATE question_sets SET status = 'PUBLISHED', updated_at = ? WHERE id = ?").bind(nowIso(), questionSetId).run();
  return c.json(await getQuestionSet(c.env.DB, ownerId, questionSetId));
});

api.get('/practice/sessions', async (c) => {
  const rows = await c.env.DB.prepare('SELECT id FROM practice_sessions WHERE owner_id = ? ORDER BY created_at DESC LIMIT 30').bind(c.get('userId')).all<{ id: string }>();
  return c.json(await Promise.all(rows.results.map((row) => getPracticeSession(c.env.DB, c.get('userId'), row.id))));
});

api.post('/practice/sessions', async (c) => {
  const body = await readBody(c);
  const ownerId = c.get('userId');
  const questionSetId = String(body.questionSetId ?? '');
  const set = await c.env.DB.prepare("SELECT id FROM question_sets WHERE id = ? AND owner_id = ? AND status = 'PUBLISHED'").bind(questionSetId, ownerId).first<{ id: string }>();
  if (!set) return fail(c, 404, 'Published question set not found');
  const sessionId = id();
  const now = nowIso();
  await c.env.DB.prepare('INSERT INTO practice_sessions(id, owner_id, question_set_id, status, current_question_order, started_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(sessionId, ownerId, questionSetId, 'IN_PROGRESS', 0, now, now, now).run();
  await addEvent(c.env.DB, ownerId, 'practice.session.created', { sessionId });
  return c.json(await getPracticeSession(c.env.DB, ownerId, sessionId), 201);
});

api.get('/practice/sessions/:id', async (c) => {
  const session = await getPracticeSession(c.env.DB, c.get('userId'), c.req.param('id'));
  return session ? c.json(session) : fail(c, 404, 'Practice session not found');
});

api.put('/practice/sessions/:id/answers/:questionId', async (c) => {
  const ownerId = c.get('userId');
  const sessionId = c.req.param('id');
  const questionId = c.req.param('questionId');
  const body = await readBody(c);
  const session = await c.env.DB.prepare("SELECT id, question_set_id, current_question_order, status FROM practice_sessions WHERE id = ? AND owner_id = ?").bind(sessionId, ownerId).first<{ id: string; question_set_id: string; current_question_order: number; status: string }>();
  if (!session) return fail(c, 404, 'Practice session not found');
  if (session.status !== 'IN_PROGRESS') return fail(c, 409, 'This practice session is already closed');
  const question = await c.env.DB.prepare('SELECT id, question_order FROM questions WHERE id = ? AND question_set_id = ?').bind(questionId, session.question_set_id).first<{ id: string; question_order: number }>();
  if (!question) return fail(c, 404, 'Question not found');
  const key = String(body.idempotencyKey ?? '');
  if (!key) return fail(c, 400, 'Idempotency key is required');
  const prior = await c.env.DB.prepare('SELECT a.id, a.revision FROM answer_mutations m JOIN session_answers a ON a.id = m.answer_id WHERE m.session_id = ? AND m.idempotency_key = ?').bind(sessionId, key).first<{ id: string; revision: number }>();
  if (prior) return c.json({ answer: { id: prior.id, revision: prior.revision }, session: { currentQuestionOrder: session.current_question_order } });
  const existing = await c.env.DB.prepare('SELECT id, revision FROM session_answers WHERE session_id = ? AND question_id = ?').bind(sessionId, questionId).first<{ id: string; revision: number }>();
  const answerId = existing?.id ?? id();
  const revision = Math.max(existing ? existing.revision + 1 : 1, Number(body.revision ?? 1));
  const response = String(body.response ?? '').slice(0, 20_000);
  const now = nowIso();
  const answerStatement = existing
    ? c.env.DB.prepare('UPDATE session_answers SET response = ?, revision = ?, answered_at = ? WHERE id = ?').bind(response, revision, now, answerId)
    : c.env.DB.prepare('INSERT INTO session_answers(id, session_id, question_id, response, revision, answered_at) VALUES (?, ?, ?, ?, ?, ?)').bind(answerId, sessionId, questionId, response, revision, now);
  await c.env.DB.batch([
    answerStatement,
    c.env.DB.prepare('INSERT INTO answer_mutations(session_id, idempotency_key, answer_id, created_at) VALUES (?, ?, ?, ?)').bind(sessionId, key, answerId, now),
    c.env.DB.prepare('UPDATE practice_sessions SET current_question_order = MAX(current_question_order, ?), updated_at = ? WHERE id = ?').bind(question.question_order + 1, now, sessionId),
  ]);
  const currentQuestionOrder = Math.max(session.current_question_order, question.question_order + 1);
  return c.json({ answer: { id: answerId, revision }, session: { currentQuestionOrder } });
});

api.post('/practice/sessions/:id/coaching-summary', async (c) => {
  const ownerId = c.get('userId');
  const sessionId = c.req.param('id');
  const body = await readBody(c);
  const key = String(body.idempotencyKey ?? '');
  const session = await c.env.DB.prepare('SELECT id, coaching_idempotency_key FROM practice_sessions WHERE id = ? AND owner_id = ?').bind(sessionId, ownerId).first<{ id: string; coaching_idempotency_key: string | null }>();
  if (!session) return fail(c, 404, 'Practice session not found');
  if (!key) return fail(c, 400, 'Idempotency key is required');
  if (!session.coaching_idempotency_key) {
    const summary = { ...body };
    delete summary.idempotencyKey;
    await c.env.DB.prepare("UPDATE practice_sessions SET coaching_summary_json = ?, coaching_status = 'SUCCEEDED', coaching_idempotency_key = ?, feature_set_version = ?, device_model_version = ?, updated_at = ? WHERE id = ? AND owner_id = ?")
      .bind(JSON.stringify(summary), key, String(body.featureSetVersion ?? 'unknown'), String(body.modelVersion ?? 'unknown'), nowIso(), sessionId, ownerId).run();
  }
  return c.json(await getPracticeSession(c.env.DB, ownerId, sessionId));
});

api.post('/practice/sessions/:id/complete', async (c) => {
  const ownerId = c.get('userId');
  const sessionId = c.req.param('id');
  const session = await c.env.DB.prepare('SELECT id, status FROM practice_sessions WHERE id = ? AND owner_id = ?').bind(sessionId, ownerId).first<{ id: string; status: string }>();
  if (!session) return fail(c, 404, 'Practice session not found');
  if (session.status === 'CANCELLED') return fail(c, 409, 'Cancelled practice sessions cannot be completed');
  const now = nowIso();
  await c.env.DB.prepare("UPDATE practice_sessions SET status = 'COMPLETED', completed_at = COALESCE(completed_at, ?), updated_at = ? WHERE id = ? AND owner_id = ?").bind(now, now, sessionId, ownerId).run();
  return c.json(await getPracticeSession(c.env.DB, ownerId, sessionId));
});

api.post('/practice/sessions/:id/cancel', async (c) => {
  const ownerId = c.get('userId');
  const sessionId = c.req.param('id');
  const result = await c.env.DB.prepare("UPDATE practice_sessions SET status = 'CANCELLED', updated_at = ? WHERE id = ? AND owner_id = ? AND status = 'IN_PROGRESS'").bind(nowIso(), sessionId, ownerId).run();
  if (!result.meta.changes) return fail(c, 404, 'Active practice session not found');
  return c.json(await getPracticeSession(c.env.DB, ownerId, sessionId));
});

api.post('/practice/sessions/:id/evaluate', async (c) => {
  const ownerId = c.get('userId');
  const sessionId = c.req.param('id');
  const session = await c.env.DB.prepare("SELECT id FROM practice_sessions WHERE id = ? AND owner_id = ? AND status = 'COMPLETED'").bind(sessionId, ownerId).first<{ id: string }>();
  if (!session) return fail(c, 409, 'Complete the practice session before evaluation');
  let evaluation = await c.env.DB.prepare('SELECT id, status FROM practice_evaluations WHERE session_id = ?').bind(sessionId).first<{ id: string; status: string }>();
  if (!evaluation || evaluation.status === 'FAILED') {
    const now = nowIso();
    const evaluationId = evaluation?.id ?? id();
    if (evaluation) await c.env.DB.prepare("UPDATE practice_evaluations SET status = 'QUEUED', error_code = NULL, updated_at = ? WHERE id = ?").bind(now, evaluationId).run();
    else await c.env.DB.prepare('INSERT INTO practice_evaluations(id, owner_id, session_id, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)').bind(evaluationId, ownerId, sessionId, 'QUEUED', now, now).run();
    await enqueue(c.env, { type: 'evaluate_practice', ownerId, sessionId });
  }
  return c.json(await getPracticeSession(c.env.DB, ownerId, sessionId));
});

api.get('/practice/sessions/:id/coaching', async (c) => {
  const ownerId = c.get('userId');
  const sessionId = c.req.param('id');
  const session = await c.env.DB.prepare('SELECT id, coaching_summary_json FROM practice_sessions WHERE id = ? AND owner_id = ?').bind(sessionId, ownerId).first<{ id: string; coaching_summary_json: string | null }>();
  if (!session) return fail(c, 404, 'Practice session not found');
  const evaluation = await c.env.DB.prepare('SELECT status, score, feedback_json FROM practice_evaluations WHERE session_id = ?').bind(sessionId).first<{ status: string; score: number | null; feedback_json: string | null }>();
  const feedback = readJson<Record<string, any>>(evaluation?.feedback_json, {});
  const summary = readJson<Record<string, any>>(session.coaching_summary_json, {});
  const facial = summary.facialExpressions;
  return c.json({
    status: evaluation?.status ?? 'PARTIAL', score: evaluation?.score ?? null, scoreVersion: feedback.scoreVersion ?? 'local-v1',
    dimensions: feedback.breakdown ?? [], strengths: feedback.strengths ?? [], focusAreas: feedback.improvements ?? [],
    nextActions: ['Thêm ví dụ cụ thể theo cấu trúc tình huống, hành động, kết quả.', 'Luyện nói rõ ý chính trước khi đi vào chi tiết.'],
    modalities: { content: evaluation?.status ?? 'PENDING', voice: summary.voice ? 'AVAILABLE' : 'NOT_ANALYZED', nonVerbal: summary.nonVerbal ? 'AVAILABLE' : 'NOT_ANALYZED' },
    mediaInsights: { voice: summary.voice ? { status: 'PARTIAL', reason: 'Local-v1 summary', featureSetVersion: summary.featureSetVersion ?? 'unknown', confidence: summary.confidence ?? 0, ...summary.voice } : null,
      nonVerbal: summary.nonVerbal ? { status: 'PARTIAL', reason: 'Local-v1 summary', featureSetVersion: summary.featureSetVersion ?? 'unknown', confidence: summary.confidence ?? 0, ...summary.nonVerbal } : null },
    facialExpressions: facial ?? null,
  });
});

api.get('/practice/sessions/:id/chat/messages', async (c) => {
  const ownerId = c.get('userId');
  const sessionId = c.req.param('id');
  const owned = await c.env.DB.prepare('SELECT id FROM practice_sessions WHERE id = ? AND owner_id = ?').bind(sessionId, ownerId).first<{ id: string }>();
  if (!owned) return fail(c, 404, 'Practice session not found');
  const messages = await c.env.DB.prepare('SELECT id, role, text, created_at FROM practice_chat_messages WHERE session_id = ? AND owner_id = ? ORDER BY created_at').bind(sessionId, ownerId).all<Record<string, unknown>>();
  return c.json({ messages: messages.results.map((item) => ({ id: item.id, role: item.role, text: item.text, createdAt: item.created_at })) });
});

api.post('/practice/sessions/:id/chat/messages', async (c) => {
  const ownerId = c.get('userId');
  const sessionId = c.req.param('id');
  const body = await readBody(c);
  const message = String(body.message ?? '').trim().slice(0, 4000);
  const key = String(body.idempotencyKey ?? '');
  const owned = await c.env.DB.prepare('SELECT id FROM practice_sessions WHERE id = ? AND owner_id = ?').bind(sessionId, ownerId).first<{ id: string }>();
  if (!owned) return fail(c, 404, 'Practice session not found');
  if (!message || !key) return fail(c, 400, 'A message and idempotency key are required');
  const prior = await c.env.DB.prepare('SELECT id FROM practice_chat_messages WHERE session_id = ? AND idempotency_key = ? AND role = ?').bind(sessionId, key, 'USER').first<{ id: string }>();
  if (!prior) {
    const now = nowIso();
    const assistant = `Hãy trả lời trực tiếp vào trọng tâm, đưa ra một ví dụ cụ thể và kết thúc bằng kết quả có thể đo lường. Bạn có thể thử viết câu trả lời theo ba ý: bối cảnh, hành động, kết quả.`;
    await c.env.DB.batch([
      c.env.DB.prepare('INSERT INTO practice_chat_messages(id, owner_id, session_id, idempotency_key, role, text, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(id(), ownerId, sessionId, key, 'USER', message, now),
      c.env.DB.prepare('INSERT INTO practice_chat_messages(id, owner_id, session_id, idempotency_key, role, text, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(id(), ownerId, sessionId, key, 'ASSISTANT', assistant, new Date(Date.now() + 1).toISOString()),
    ]);
  }
  const messages = await c.env.DB.prepare('SELECT id, role, text, created_at FROM practice_chat_messages WHERE session_id = ? AND owner_id = ? ORDER BY created_at').bind(sessionId, ownerId).all<Record<string, unknown>>();
  return c.json({ messages: messages.results.map((item) => ({ id: item.id, role: item.role, text: item.text, createdAt: item.created_at })) });
});

api.delete('/practice/sessions/:id/chat', async (c) => {
  const sessionId = c.req.param('id');
  const owned = await c.env.DB.prepare('SELECT id FROM practice_sessions WHERE id = ? AND owner_id = ?').bind(sessionId, c.get('userId')).first<{ id: string }>();
  if (!owned) return fail(c, 404, 'Practice session not found');
  await c.env.DB.prepare('DELETE FROM practice_chat_messages WHERE session_id = ? AND owner_id = ?').bind(sessionId, c.get('userId')).run();
  return c.json({ ok: true });
});

api.post('/practice/sessions/:sessionId/media', async (c) => {
  const ownerId = c.get('userId');
  const sessionId = c.req.param('sessionId');
  const body = await readBody(c);
  const session = await c.env.DB.prepare('SELECT id FROM practice_sessions WHERE id = ? AND owner_id = ?').bind(sessionId, ownerId).first<{ id: string }>();
  if (!session) return fail(c, 404, 'Practice session not found');
  const size = Number(body.size ?? 0);
  const mime = String(body.mime ?? 'video/mp4');
  if (size < 1 || size > MAX_UPLOAD_BYTES) return fail(c, 413, 'Media must be between 1 byte and 20 MiB');
  if (!['video/mp4', 'video/quicktime', 'audio/mp4', 'audio/m4a', 'audio/mpeg', 'audio/wav'].includes(mime)) return fail(c, 400, 'Media type is not supported');
  const consentVersion = String(body.consentVersion ?? '');
  if (!consentVersion) return fail(c, 400, 'Media consent is required');
  const captureId = id();
  const objectKey = `media/${ownerId}/${captureId}`;
  const uploadToken = randomToken();
  const now = nowIso();
  const expiresAt = new Date(Date.now() + 15 * 60_000).toISOString();
  await c.env.DB.batch([
    c.env.DB.prepare('INSERT INTO media_captures(id, owner_id, session_id, modality, object_key, mime, size, status, consent_version, consented_at, retain_raw_media, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').bind(captureId, ownerId, sessionId, body.modality === 'AUDIO' ? 'AUDIO' : 'VIDEO', objectKey, mime, size, 'UPLOADING', consentVersion, now, body.retainRawMedia ? 1 : 0, now, now),
    c.env.DB.prepare("INSERT INTO upload_tokens(id, owner_id, object_key, target_kind, expected_size, mime, token_hash, expires_at) VALUES (?, ?, ?, 'MEDIA', ?, ?, ?, ?)").bind(captureId, ownerId, objectKey, size, mime, await sha256(uploadToken), expiresAt),
  ]);
  return c.json({ captureId, uploadUrl: makeUploadUrl(c.req.url, captureId, uploadToken), expiresIn: 900, status: 'UPLOADING' }, 201);
});

api.get('/practice/sessions/:sessionId/media', async (c) => {
  const ownerId = c.get('userId');
  const sessionId = c.req.param('sessionId');
  const owned = await c.env.DB.prepare('SELECT id FROM practice_sessions WHERE id = ? AND owner_id = ?').bind(sessionId, ownerId).first<{ id: string }>();
  if (!owned) return fail(c, 404, 'Practice session not found');
  const rows = await c.env.DB.prepare('SELECT id, modality, status, analysis_json, created_at FROM media_captures WHERE session_id = ? AND owner_id = ? ORDER BY created_at DESC').bind(sessionId, ownerId).all<Record<string, unknown>>();
  return c.json(rows.results.map((row) => ({ id: row.id, modality: row.modality, status: row.status, analysis: readJson(row.analysis_json as string | null, null), createdAt: row.created_at })));
});

api.post('/practice/sessions/:sessionId/media/:captureId/complete', async (c) => {
  const ownerId = c.get('userId');
  const captureId = c.req.param('captureId');
  const body = await readBody(c);
  const capture = await c.env.DB.prepare('SELECT id, object_key, status FROM media_captures WHERE id = ? AND session_id = ? AND owner_id = ?').bind(captureId, c.req.param('sessionId'), ownerId).first<{ id: string; object_key: string; status: string }>();
  if (!capture) return fail(c, 404, 'Media capture not found');
  const object = await c.env.FILES.get(capture.object_key, 'arrayBuffer');
  if (!object) return fail(c, 409, 'Upload the media file before completing the capture');
  const digest = base64Url(new Uint8Array(await crypto.subtle.digest('SHA-256', object)));
  await c.env.DB.prepare("UPDATE media_captures SET status = 'PROCESSING', sha256 = ?, updated_at = ? WHERE id = ? AND owner_id = ?")
    .bind(digest, nowIso(), captureId, ownerId).run();
  await enqueue(c.env, { type: 'analyze_media', ownerId, captureId });
  return c.json({ ok: true, status: 'PROCESSING', sha256: digest });
});

api.get('/leaderboard', async (c) => {
  const limit = Math.max(1, Math.min(50, Number(c.req.query('limit') ?? 50)));
  const rows = await c.env.DB.prepare(`SELECT u.id, u.display_name, COUNT(e.id) AS completed_sessions, AVG(e.score) AS average_score
    FROM users u JOIN practice_sessions s ON s.owner_id = u.id JOIN practice_evaluations e ON e.session_id = s.id AND e.status = 'SUCCEEDED'
    GROUP BY u.id, u.display_name HAVING COUNT(e.id) > 0 ORDER BY average_score DESC, completed_sessions DESC LIMIT ?`).bind(limit).all<{ id: string; display_name: string; completed_sessions: number; average_score: number }>();
  return c.json(rows.results.map((row, index) => ({ rank: index + 1, id: row.id, displayName: row.display_name, averageScore: Number(row.average_score ?? 0), completedSessions: row.completed_sessions })));
});

api.get('/leaderboard/:id', async (c) => {
  const learnerId = c.req.param('id');
  const learner = await c.env.DB.prepare('SELECT id, email, display_name, bio FROM users WHERE id = ?').bind(learnerId).first<{ id: string; email: string; display_name: string; bio: string | null }>();
  if (!learner) return fail(c, 404, 'Learner not found');
  const settings = await c.env.DB.prepare('SELECT public_email, public_bio, public_cv FROM user_settings WHERE user_id = ?').bind(learnerId).first<Record<string, unknown>>();
  const stats = await c.env.DB.prepare(`SELECT COUNT(e.id) AS completed_sessions, AVG(e.score) AS average_score FROM practice_sessions s JOIN practice_evaluations e ON e.session_id = s.id AND e.status = 'SUCCEEDED' WHERE s.owner_id = ?`).bind(learnerId).first<{ completed_sessions: number; average_score: number | null }>();
  const rankRows = await c.env.DB.prepare(`SELECT u.id, AVG(e.score) AS average_score FROM users u JOIN practice_sessions s ON s.owner_id = u.id JOIN practice_evaluations e ON e.session_id = s.id AND e.status = 'SUCCEEDED' GROUP BY u.id ORDER BY average_score DESC`).all<{ id: string; average_score: number }>();
  const rank = rankRows.results.findIndex((row) => row.id === learnerId);
  const cv = bool(settings?.public_cv as number) ? await c.env.DB.prepare("SELECT filename, extracted_text, updated_at FROM documents WHERE owner_id = ? AND kind = 'CV' AND extraction_status = 'READY' ORDER BY updated_at DESC LIMIT 1").bind(learnerId).first<{ filename: string; extracted_text: string | null; updated_at: string }>() : null;
  return c.json({ id: learner.id, displayName: learner.display_name, email: bool(settings?.public_email as number) ? learner.email : null, bio: bool(settings?.public_bio as number) ? learner.bio : null, rank: rank < 0 ? null : rank + 1, averageScore: stats?.average_score == null ? null : Number(stats.average_score), completedSessions: stats?.completed_sessions ?? 0, cv: cv ? { filename: cv.filename, extractedText: cv.extracted_text, updatedAt: cv.updated_at } : null });
});

function opportunityJson(row: Record<string, unknown>) {
  return {
    id: row.id, title: row.title, description: row.description, location: row.location, workplace: row.workplace,
    requiredSkills: readJson<string[]>(row.required_skills_json as string, []), preferredSkills: readJson<string[]>(row.preferred_skills_json as string, []),
    publishedAt: row.published_at, organization: { name: row.organization_name, status: row.organization_status },
  };
}

api.get('/opportunities', async (c) => {
  const search = (c.req.query('search') ?? '').trim().toLowerCase();
  const limit = Math.max(1, Math.min(50, Number(c.req.query('limit') ?? 50)));
  const rows = await c.env.DB.prepare("SELECT * FROM opportunities WHERE status = 'PUBLISHED' ORDER BY published_at DESC LIMIT ?").bind(limit).all<Record<string, unknown>>();
  return c.json(rows.results.filter((row) => !search || `${row.title} ${row.description} ${row.location} ${row.required_skills_json} ${row.preferred_skills_json}`.toLowerCase().includes(search)).map(opportunityJson));
});

api.get('/opportunities/applications/mine', async (c) => {
  const rows = await c.env.DB.prepare(`SELECT a.id, a.opportunity_id, a.status, a.created_at, a.updated_at, o.title, o.organization_name
    FROM applications a JOIN opportunities o ON o.id = a.opportunity_id WHERE a.learner_id = ? ORDER BY a.created_at DESC`).bind(c.get('userId')).all<Record<string, unknown>>();
  return c.json(rows.results.map((row) => ({ id: row.id, opportunityId: row.opportunity_id, status: row.status, createdAt: row.created_at, updatedAt: row.updated_at, opportunity: { title: row.title, organization: { name: row.organization_name } } })));
});

api.post('/opportunities/:id/apply', async (c) => {
  const ownerId = c.get('userId');
  const opportunityId = c.req.param('id');
  const opportunity = await c.env.DB.prepare("SELECT id, title FROM opportunities WHERE id = ? AND status = 'PUBLISHED'").bind(opportunityId).first<{ id: string; title: string }>();
  if (!opportunity) return fail(c, 404, 'Opportunity not found');
  const prior = await c.env.DB.prepare('SELECT id FROM applications WHERE opportunity_id = ? AND learner_id = ?').bind(opportunityId, ownerId).first<{ id: string }>();
  if (prior) return c.json({ id: prior.id, opportunityId, status: 'APPLIED' });
  const applicationId = id();
  const conversationId = id();
  const now = nowIso();
  await c.env.DB.batch([
    c.env.DB.prepare('INSERT INTO applications(id, opportunity_id, learner_id, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)').bind(applicationId, opportunityId, ownerId, 'APPLIED', now, now),
    c.env.DB.prepare('INSERT INTO conversations(id, learner_id, application_id, opportunity_title, recruiter_name, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(conversationId, ownerId, applicationId, opportunity.title, 'Recruitment team', now, now),
    c.env.DB.prepare('INSERT INTO notifications(id, user_id, type, title, body, data_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(id(), ownerId, 'APPLICATION_CREATED', 'Application sent', `Your application for ${opportunity.title} has been submitted.`, JSON.stringify({ opportunityId, applicationId }), now),
  ]);
  await addEvent(c.env.DB, ownerId, 'application.created', { opportunityId, applicationId });
  await addEvent(c.env.DB, ownerId, 'conversation.created', { conversationId });
  await addEvent(c.env.DB, ownerId, 'notification.created', {});
  return c.json({ id: applicationId, opportunityId, status: 'APPLIED', createdAt: now, updatedAt: now }, 201);
});

api.post('/opportunities/:id/match-cv', async (c) => {
  const ownerId = c.get('userId');
  const opportunityId = c.req.param('id');
  const body = await readBody(c);
  const documentId = String(body.documentId ?? '');
  const [document, opportunity] = await Promise.all([
    c.env.DB.prepare("SELECT id, filename, extraction_status, extracted_text FROM documents WHERE id = ? AND owner_id = ? AND extraction_status = 'READY'").bind(documentId, ownerId).first<{ id: string; filename: string; extraction_status: string; extracted_text: string | null }>(),
    c.env.DB.prepare("SELECT id FROM opportunities WHERE id = ? AND status = 'PUBLISHED'").bind(opportunityId).first<{ id: string }>(),
  ]);
  if (!document || !opportunity) return fail(c, 404, 'Ready CV or opportunity not found');
  const assessmentId = id();
  const now = nowIso();
  await c.env.DB.prepare('INSERT INTO cv_assessments(id, owner_id, document_id, opportunity_id, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(assessmentId, ownerId, documentId, opportunityId, 'QUEUED', now, now).run();
  await enqueue(c.env, { type: 'match_cv', ownerId, assessmentId });
  const result = await c.env.DB.prepare('SELECT status, result_json FROM cv_assessments WHERE id = ?').bind(assessmentId).first<{ status: string; result_json: string | null }>();
  return c.json(readJson(result?.result_json, { assessmentId, status: result?.status ?? 'QUEUED', errorCode: null, document: { id: document.id, filename: document.filename, extractionStatus: 'READY', extractedText: document.extracted_text }, score: null, threshold: 60, eligibleForInterview: false, matchedRequiredSkills: [], missingRequiredSkills: [], matchedPreferredSkills: [], evidence: {}, scoreBreakdown: {}, weights: { required: 70, preferred: 20, context: 10 }, methodology: 'local-v1 keyword evidence' }), 202);
});

api.get('/opportunities/:id/match-cv/:assessmentId', async (c) => {
  const row = await c.env.DB.prepare('SELECT result_json, status, document_id FROM cv_assessments WHERE id = ? AND opportunity_id = ? AND owner_id = ?').bind(c.req.param('assessmentId'), c.req.param('id'), c.get('userId')).first<{ result_json: string | null; status: string; document_id: string }>();
  if (!row) return fail(c, 404, 'CV assessment not found');
  if (row.result_json) return c.json(readJson(row.result_json, {}));
  const document = await c.env.DB.prepare('SELECT id, filename, extraction_status, extracted_text FROM documents WHERE id = ?').bind(row.document_id).first<{ id: string; filename: string; extraction_status: string; extracted_text: string | null }>();
  return c.json({ assessmentId: c.req.param('assessmentId'), status: row.status, document: document ? { id: document.id, filename: document.filename, extractionStatus: document.extraction_status, extractedText: document.extracted_text } : {}, score: null, threshold: 60, eligibleForInterview: false, matchedRequiredSkills: [], missingRequiredSkills: [], matchedPreferredSkills: [], evidence: {}, scoreBreakdown: {}, weights: { required: 70, preferred: 20, context: 10 }, methodology: 'local-v1 keyword evidence' });
});

api.get('/conversations', async (c) => {
  const rows = await c.env.DB.prepare('SELECT * FROM conversations WHERE learner_id = ? ORDER BY updated_at DESC LIMIT 50').bind(c.get('userId')).all<Record<string, unknown>>();
  const conversations = await Promise.all(rows.results.map(async (row) => {
    const lastMessage = await c.env.DB.prepare('SELECT id, sender_id, sender_name, body, created_at, read_at FROM messages WHERE conversation_id = ? ORDER BY created_at DESC LIMIT 1').bind(row.id).first<Record<string, unknown>>();
    return {
      id: row.id, type: 'DIRECT', applicationId: row.application_id,
      participants: [
        { userId: row.learner_id, user: { displayName: c.get('displayName') } },
        { userId: 'demo-recruiter', user: { displayName: row.recruiter_name } },
      ],
      application: row.application_id ? { opportunity: { title: row.opportunity_title } } : null,
      messages: lastMessage ? [{ id: lastMessage.id, senderId: lastMessage.sender_id, sender: { displayName: lastMessage.sender_name }, body: lastMessage.body, createdAt: lastMessage.created_at, readAt: lastMessage.read_at }] : [],
    };
  }));
  return c.json(conversations);
});

api.get('/conversations/:id/messages', async (c) => {
  const ownerId = c.get('userId');
  const conversationId = c.req.param('id');
  const conversation = await c.env.DB.prepare('SELECT id FROM conversations WHERE id = ? AND learner_id = ?').bind(conversationId, ownerId).first<{ id: string }>();
  if (!conversation) return fail(c, 404, 'Conversation not found');
  const since = c.req.query('since');
  const query = since
    ? c.env.DB.prepare('SELECT id, sender_id, sender_name, body, created_at, read_at FROM messages WHERE conversation_id = ? AND created_at > ? ORDER BY created_at').bind(conversationId, since)
    : c.env.DB.prepare('SELECT id, sender_id, sender_name, body, created_at, read_at FROM messages WHERE conversation_id = ? ORDER BY created_at').bind(conversationId);
  const rows = await query.all<Record<string, unknown>>();
  return c.json(rows.results.map((row) => ({ id: row.id, senderId: row.sender_id, sender: { displayName: row.sender_name }, body: row.body, createdAt: row.created_at, readAt: row.read_at })));
});

api.post('/conversations/:id/messages', async (c) => {
  const ownerId = c.get('userId');
  const conversationId = c.req.param('id');
  const body = await readBody(c);
  const messageBody = String(body.body ?? '').trim().slice(0, 4000);
  if (!messageBody) return fail(c, 400, 'Message cannot be empty');
  const conversation = await c.env.DB.prepare('SELECT id FROM conversations WHERE id = ? AND learner_id = ?').bind(conversationId, ownerId).first<{ id: string }>();
  if (!conversation) return fail(c, 404, 'Conversation not found');
  const messageId = id();
  const now = nowIso();
  await c.env.DB.batch([
    c.env.DB.prepare('INSERT INTO messages(id, conversation_id, sender_id, sender_name, body, created_at) VALUES (?, ?, ?, ?, ?, ?)').bind(messageId, conversationId, ownerId, c.get('displayName'), messageBody, now),
    c.env.DB.prepare('UPDATE conversations SET updated_at = ? WHERE id = ?').bind(now, conversationId),
  ]);
  await addEvent(c.env.DB, ownerId, 'message.created', { conversationId, messageId });
  return c.json({ id: messageId, senderId: ownerId, sender: { displayName: c.get('displayName') }, body: messageBody, createdAt: now, readAt: null }, 201);
});

api.patch('/conversations/:id/read', async (c) => {
  const ownerId = c.get('userId');
  const conversationId = c.req.param('id');
  const conversation = await c.env.DB.prepare('SELECT id FROM conversations WHERE id = ? AND learner_id = ?').bind(conversationId, ownerId).first<{ id: string }>();
  if (!conversation) return fail(c, 404, 'Conversation not found');
  const now = nowIso();
  await c.env.DB.batch([
    c.env.DB.prepare('UPDATE conversations SET last_read_at = ? WHERE id = ?').bind(now, conversationId),
    c.env.DB.prepare('UPDATE messages SET read_at = ? WHERE conversation_id = ? AND sender_id != ? AND read_at IS NULL').bind(now, conversationId, ownerId),
  ]);
  await addEvent(c.env.DB, ownerId, 'conversation.read', { conversationId });
  return c.json({ ok: true });
});

api.get('/notifications', async (c) => {
  const ownerId = c.get('userId');
  const rows = await c.env.DB.prepare('SELECT id, type, title, body, data_json, read_at, created_at FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 50').bind(ownerId).all<Record<string, unknown>>();
  const unread = await c.env.DB.prepare('SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND read_at IS NULL').bind(ownerId).first<{ count: number }>();
  return c.json({ items: rows.results.map((row) => ({ id: row.id, type: row.type, title: row.title, body: row.body, data: readJson(row.data_json as string | null, null), readAt: row.read_at, createdAt: row.created_at })), unreadCount: unread?.count ?? 0 });
});

api.patch('/notifications/:id/read', async (c) => {
  const result = await c.env.DB.prepare('UPDATE notifications SET read_at = COALESCE(read_at, ?) WHERE id = ? AND user_id = ?').bind(nowIso(), c.req.param('id'), c.get('userId')).run();
  if (!result.meta.changes) return fail(c, 404, 'Notification not found');
  await addEvent(c.env.DB, c.get('userId'), 'notification.read', { notificationId: c.req.param('id') });
  return c.json({ ok: true });
});

api.patch('/notifications/read-all', async (c) => {
  await c.env.DB.prepare('UPDATE notifications SET read_at = COALESCE(read_at, ?) WHERE user_id = ?').bind(nowIso(), c.get('userId')).run();
  await addEvent(c.env.DB, c.get('userId'), 'notification.read-all');
  return c.json({ ok: true });
});

api.get('/realtime/poll', async (c) => {
  const after = Math.max(0, Number(c.req.query('after') ?? 0));
  const events = await c.env.DB.prepare('SELECT id, event_type, data_json, created_at FROM realtime_events WHERE user_id = ? AND id > ? ORDER BY id LIMIT 50').bind(c.get('userId'), after).all<Record<string, unknown>>();
  return c.json({ events: events.results.map((row) => ({ id: row.id, type: row.event_type, data: readJson(row.data_json as string, {}), createdAt: row.created_at })) });
});

api.notFound((c) => fail(c, 404, 'Mobile API endpoint not found'));

app.route('/api/v1', api);

export default {
  fetch: app.fetch,
  async queue(batch: MessageBatch<MobileJob>, env: Bindings) {
    for (const message of batch.messages) {
      try {
        await processJob(env, message.body);
        message.ack();
      } catch (error) {
        console.error('Mobile queue job failed', message.body.type, error);
        message.retry();
      }
    }
  },
  async scheduled(_controller: ScheduledController, env: Bindings, ctx: ExecutionContext) {
    ctx.waitUntil(Promise.all([
      env.DB.prepare('DELETE FROM auth_challenges WHERE expires_at < ?').bind(nowIso()).run(),
      env.DB.prepare('DELETE FROM sessions WHERE expires_at < ? OR revoked_at < ?').bind(nowIso(), new Date(Date.now() - 7 * 24 * 60 * 60_000).toISOString()).run(),
      env.DB.prepare('DELETE FROM upload_tokens WHERE expires_at < ? OR used_at < ?').bind(nowIso(), new Date(Date.now() - 24 * 60 * 60_000).toISOString()).run(),
      env.DB.prepare("DELETE FROM realtime_events WHERE created_at < ?").bind(new Date(Date.now() - 7 * 24 * 60 * 60_000).toISOString()).run(),
    ]));
  },
};
