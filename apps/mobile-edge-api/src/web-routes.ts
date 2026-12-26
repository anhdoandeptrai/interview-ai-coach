import { Hono, type Context } from 'hono';
import { createMiddleware } from 'hono/factory';
import type { AppEnv } from './shared';
import { addEvent, addOrganizationEvent, addRoleEvent, id, nowIso, parseMessageAttachments, readJson } from './shared';
import { matchCvText } from './matching';
import { formatMessagePushPreview, sendPushToUser } from './push';

type UserRole = 'UNIVERSITY_ADMIN' | 'RECRUITER';
type OrganizationRow = { id: string; name: string; slug: string; description: string | null; status: string; created_at: string; updated_at: string };

function fail(c: Context<AppEnv>, status: 400 | 401 | 403 | 404 | 409 | 413 | 500 | 502 | 503, message: string) {
  return c.json({ message }, status);
}

async function readBody(c: Context<AppEnv>): Promise<Record<string, any>> {
  try { return await c.req.json(); } catch { return {}; }
}

function csvEscape(value: unknown): string {
  return `"${String(value ?? '').replaceAll('"', '""')}"`;
}

const MAX_CHAT_IMAGE_BYTES = 8 * 1024 * 1024;

function chatImageFormat(bytes: Uint8Array): { mime: string; extension: string } | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { mime: 'image/jpeg', extension: 'jpg' };
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 && bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a) return { mime: 'image/png', extension: 'png' };
  if (bytes.length >= 12 && String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP') return { mime: 'image/webp', extension: 'webp' };
  if (bytes.length >= 6 && ['GIF87a', 'GIF89a'].includes(String.fromCharCode(...bytes.slice(0, 6)))) return { mime: 'image/gif', extension: 'gif' };
  return null;
}

function asArrayJson(value: unknown): string[] {
  return readJson<string[]>(typeof value === 'string' ? value : null, []);
}

function asObjectJson(value: unknown): Record<string, unknown> | null {
  if (typeof value !== 'string') return null;
  return readJson<Record<string, unknown> | null>(value, null);
}

function numericMetrics(source: unknown, keys: string[]): Record<string, number | null> | null {
  if (!source || typeof source !== 'object' || Array.isArray(source)) return null;
  const values = Object.fromEntries(keys.map((key) => {
    const value = (source as Record<string, unknown>)[key];
    return [key, typeof value === 'number' && Number.isFinite(value) ? value : null];
  }));
  return Object.values(values).some((value) => value !== null) ? values : null;
}

function safeMediaAnalysis(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const source = value as Record<string, unknown>;
  const status = typeof source.status === 'string' && ['READY', 'PARTIAL', 'FAILED', 'INSUFFICIENT_DATA'].includes(source.status)
    ? source.status
    : null;
  const rawModalities = source.modalities && typeof source.modalities === 'object' && !Array.isArray(source.modalities)
    ? source.modalities as Record<string, unknown>
    : null;
  const modalities = rawModalities ? Object.fromEntries(['voice', 'nonVerbal']
    .flatMap((key) => typeof rawModalities[key] === 'string' ? [[key, rawModalities[key]]] : [])) : undefined;
  const confidence = typeof source.confidence === 'number' && Number.isFinite(source.confidence)
    ? Math.max(0, Math.min(1, source.confidence))
    : undefined;
  return {
    ...(status ? { status } : {}),
    ...(modalities && Object.keys(modalities).length ? { modalities } : {}),
    ...(confidence !== undefined ? { confidence } : {}),
  };
}

async function sampleFingerprint(value: string): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)));
  return Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function requireRole(role: UserRole) {
  return createMiddleware<AppEnv>(async (c, next) => {
    const row = await c.env.DB.prepare('SELECT roles_json FROM users WHERE id = ?').bind(c.get('userId')).first<{ roles_json: string }>();
    const roles = asArrayJson(row?.roles_json);
    if (!roles.includes(role)) return fail(c, 403, role === 'UNIVERSITY_ADMIN' ? 'University admin role required' : 'Recruiter role required');
    await next();
  });
}

async function recordAudit(c: Context<AppEnv>, actorId: string, action: string, target: string | null, metadata: Record<string, unknown> = {}) {
  await c.env.DB.prepare('INSERT INTO audit_logs(id, actor_id, action, target, result, metadata_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .bind(id(), actorId, action, target, 'SUCCESS', JSON.stringify(metadata), nowIso()).run();
}

function organizationJson(row: OrganizationRow) {
  return { id: row.id, name: row.name, slug: row.slug, description: row.description, status: row.status, createdAt: row.created_at, updatedAt: row.updated_at };
}

function organizationSlug(value: string): string {
  return value.trim().toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/gu, '').replace(/[^a-z0-9]+/gu, '-').replace(/^-|-$/gu, '').slice(0, 80);
}

function recruiterOpportunityJson(row: Record<string, unknown>) {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    location: row.location ?? null,
    workplace: row.workplace ?? null,
    status: row.status,
    requiredSkills: asArrayJson(row.required_skills_json),
    preferredSkills: asArrayJson(row.preferred_skills_json),
    requiredWeight: Number(row.required_weight ?? 70),
    preferredWeight: Number(row.preferred_weight ?? 20),
    contextWeight: Number(row.context_weight ?? 10),
    matchThreshold: Number(row.match_threshold ?? 60),
    publishedAt: row.status === 'PUBLISHED' ? row.published_at ?? null : null,
    organization: { id: row.organization_id, name: row.org_name ?? row.organization_name, slug: row.org_slug, status: row.org_status ?? row.organization_status },
  };
}

async function recruiterOpportunity(db: D1Database, opportunityId: string, userId: string) {
  return db.prepare(`SELECT o.*, org.name AS org_name, org.slug AS org_slug, org.status AS org_status
    FROM opportunities o
    JOIN organization_members m ON m.organization_id = o.organization_id AND m.user_id = ?
    JOIN organizations org ON org.id = o.organization_id
    WHERE o.id = ?`).bind(userId, opportunityId).first<Record<string, unknown>>();
}

async function recruiterApplications(c: Context<AppEnv>, opportunityId: string) {
  const opportunity = await recruiterOpportunity(c.env.DB, opportunityId, c.get('userId'));
  if (!opportunity) return null;
  const rows = await c.env.DB.prepare(`SELECT a.id, a.opportunity_id, a.learner_id, a.status, a.created_at, a.updated_at,
      u.display_name, u.email, u.bio, privacy.public_email, privacy.public_bio, privacy.public_cv, privacy.allow_recruiter_messages
    FROM applications a JOIN users u ON u.id = a.learner_id
    LEFT JOIN user_settings privacy ON privacy.user_id = u.id
    WHERE a.opportunity_id = ? ORDER BY a.created_at DESC`).bind(opportunityId).all<Record<string, unknown>>();

  const mapped = await Promise.all(rows.results.map(async (application) => {
    const userId = String(application.learner_id);
    const stats = await c.env.DB.prepare(`SELECT COUNT(*) AS completed,
        SUM(CASE WHEN e.status = 'SUCCEEDED' THEN 1 ELSE 0 END) AS evaluated,
        AVG(CASE WHEN e.status = 'SUCCEEDED' THEN e.score END) AS average,
        MAX(CASE WHEN e.status = 'SUCCEEDED' THEN e.score END) AS best
      FROM practice_sessions s LEFT JOIN practice_evaluations e ON e.session_id = s.id
      WHERE s.owner_id = ? AND s.status = 'COMPLETED'`).bind(userId).first<{ completed: number; evaluated: number | null; average: number | null; best: number | null }>();
    const evidenceRows = await c.env.DB.prepare(`SELECT s.id, s.completed_at, s.updated_at, s.coaching_summary_json, s.coaching_status,
        q.title, q.mode, q.duration_seconds, e.status AS evaluation_status, e.score, e.feedback_json, e.completed_at AS evaluated_at
      FROM practice_sessions s JOIN question_sets q ON q.id = s.question_set_id
      LEFT JOIN practice_evaluations e ON e.session_id = s.id
      WHERE s.owner_id = ? AND s.status = 'COMPLETED' ORDER BY COALESCE(s.completed_at, s.updated_at) DESC LIMIT 10`).bind(userId).all<Record<string, unknown>>();
    const media = await c.env.DB.prepare('SELECT session_id, modality, status, analysis_json FROM media_captures WHERE owner_id = ? ORDER BY created_at DESC').bind(userId).all<Record<string, unknown>>();
    const cv = Number(application.public_cv ?? 1) !== 0
      ? await c.env.DB.prepare("SELECT id, filename, extracted_text, updated_at FROM documents WHERE owner_id = ? AND kind = 'CV' AND extraction_status = 'READY' ORDER BY updated_at DESC LIMIT 1").bind(userId).first<{ id: string; filename: string; extracted_text: string | null; updated_at: string }>()
      : null;
    const score = stats?.average == null ? null : Math.round(stats.average * 10) / 10;
    const required = asArrayJson(opportunity.required_skills_json);
    const preferred = asArrayJson(opportunity.preferred_skills_json);
    const cvMatch = cv ? matchCvText({
      title: String(opportunity.title), description: String(opportunity.description), text: cv.extracted_text ?? '',
      requiredSkills: required, preferredSkills: preferred,
      requiredWeight: Number(opportunity.required_weight ?? 70), preferredWeight: Number(opportunity.preferred_weight ?? 20),
      contextWeight: Number(opportunity.context_weight ?? 10), threshold: Number(opportunity.match_threshold ?? 60),
    }) : null;
    const compatibility = cvMatch?.score ?? null;
    const practiceEvidence = await Promise.all(evidenceRows.results.map(async (session) => {
      const summary = asObjectJson(session.feedback_json) ?? asObjectJson(session.coaching_summary_json);
      const mediaItems = media.results.filter((item) => item.session_id === session.id).map((item) => {
        const analysis = asObjectJson(item.analysis_json);
        return { modality: item.modality, status: item.status, analysisStatus: typeof analysis?.status === 'string' ? analysis.status : null, confidence: typeof analysis?.confidence === 'number' ? analysis.confidence : null };
      });
      return {
        sessionId: session.id,
        mode: session.mode,
        title: session.title,
        durationSeconds: session.duration_seconds,
        completedAt: session.completed_at ?? session.updated_at,
        score: session.evaluation_status === 'SUCCEEDED' ? session.score : null,
        evaluationStatus: session.evaluation_status ?? null,
        evaluatedAt: session.evaluated_at ?? null,
        feedback: summary ? { summary: typeof summary.summary === 'string' ? summary.summary.slice(0, 600) : null, strengths: Array.isArray(summary.strengths) ? summary.strengths.filter((x) => typeof x === 'string').slice(0, 4) : [], improvements: Array.isArray(summary.improvements) ? summary.improvements.filter((x) => typeof x === 'string').slice(0, 4) : [] } : null,
        media: mediaItems,
      };
    }));
    return {
      id: application.id,
      opportunityId: application.opportunity_id,
      learnerId: userId,
      status: application.status,
      createdAt: application.created_at,
      updatedAt: application.updated_at,
      learner: {
        id: userId,
        displayName: application.display_name,
        email: Number(application.public_email ?? 1) !== 0 ? application.email : null,
        bio: Number(application.public_bio ?? 1) !== 0 ? application.bio : null,
        allowRecruiterMessages: Number(application.allow_recruiter_messages ?? 1) !== 0,
      },
      practiceSummary: { completedSessions: stats?.completed ?? 0, evaluatedSessions: stats?.evaluated ?? 0, averageScore: score, bestScore: stats?.best ?? null },
      practiceEvidence,
      readinessScore: score,
      compatibilityScore: compatibility,
      scoreBreakdown: cvMatch ? { ...cvMatch.scoreBreakdown, weights: cvMatch.weights } : null,
      matchingSkills: cvMatch?.matchedRequiredSkills ?? [],
      requiredSkills: required,
      matchThreshold: Number(opportunity.match_threshold ?? 60),
      cv: cv ? { id: cv.id, filename: cv.filename, extractedText: cv.extracted_text?.slice(0, 12000) ?? null, updatedAt: cv.updated_at } : null,
    };
  }));
  return mapped.sort((a, b) => (b.compatibilityScore ?? -1) - (a.compatibilityScore ?? -1) || (b.readinessScore ?? -1) - (a.readinessScore ?? -1)).map((item, index) => ({ rank: index + 1, ...item }));
}

export function createRecruiterRoutes() {
  const routes = new Hono<AppEnv>();
  routes.use('*', requireRole('RECRUITER'));

  routes.post('/organizations', async (c) => {
    const body = await readBody(c);
    const name = String(body.name ?? '').trim();
    const description = String(body.description ?? '').trim() || null;
    const slug = organizationSlug(String(body.slug ?? name));
    if (name.length < 2 || name.length > 160 || slug.length < 2) return fail(c, 400, 'Organization name or slug is invalid');
    if (description && description.length > 1000) return fail(c, 400, 'Organization description is too long');
    const existing = await c.env.DB.prepare('SELECT id FROM organizations WHERE slug = ?').bind(slug).first<{ id: string }>();
    if (existing) return fail(c, 409, 'An organization with this slug already exists');
    const organizationId = id();
    const now = nowIso();
    await c.env.DB.batch([
      c.env.DB.prepare('INSERT INTO organizations(id, name, slug, description, status, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').bind(organizationId, name, slug, description, 'PENDING', c.get('userId'), now, now),
      c.env.DB.prepare('INSERT INTO organization_members(organization_id, user_id, role, created_at) VALUES (?, ?, ?, ?)').bind(organizationId, c.get('userId'), 'OWNER', now),
    ]);
    await recordAudit(c, c.get('userId'), 'recruiter.organization.created', organizationId, { slug });
    await addRoleEvent(c.env, 'UNIVERSITY_ADMIN', 'organization.created', { organizationId, name, status: 'PENDING' });
    return c.json(organizationJson({ id: organizationId, name, slug, description, status: 'PENDING', created_at: now, updated_at: now }), 201);
  });

  routes.get('/organizations', async (c) => {
    const rows = await c.env.DB.prepare(`SELECT o.* FROM organizations o JOIN organization_members m ON m.organization_id = o.id
      WHERE m.user_id = ? ORDER BY o.created_at DESC`).bind(c.get('userId')).all<OrganizationRow>();
    return c.json(rows.results.map(organizationJson));
  });

  routes.patch('/organizations/:id', async (c) => {
    const organizationId = c.req.param('id');
    const body = await readBody(c);
    const current = await c.env.DB.prepare(`SELECT o.* FROM organizations o JOIN organization_members m ON m.organization_id = o.id
      WHERE o.id = ? AND m.user_id = ?`).bind(organizationId, c.get('userId')).first<OrganizationRow>();
    if (!current) return fail(c, 404, 'Organization not found');
    const name = body.name === undefined ? current.name : String(body.name).trim();
    const description = body.description === undefined ? current.description : String(body.description).trim() || null;
    if (name.length < 2 || name.length > 160 || (description?.length ?? 0) > 1000) return fail(c, 400, 'Organization details are invalid');
    const now = nowIso();
    await c.env.DB.prepare('UPDATE organizations SET name = ?, description = ?, updated_at = ? WHERE id = ?').bind(name, description, now, organizationId).run();
    await recordAudit(c, c.get('userId'), 'recruiter.organization.updated', organizationId);
    return c.json(organizationJson({ ...current, name, description, updated_at: now }));
  });

  routes.get('/opportunities', async (c) => {
    const status = c.req.query('status');
    const search = (c.req.query('search') ?? '').trim();
    const normalizedStatus = status && ['DRAFT', 'PUBLISHED', 'CLOSED'].includes(status) ? status : null;
    const rows = await c.env.DB.prepare(`SELECT o.*, org.name AS org_name, org.slug AS org_slug, org.status AS org_status
      FROM opportunities o JOIN organization_members m ON m.organization_id = o.organization_id
      JOIN organizations org ON org.id = o.organization_id
      WHERE m.user_id = ? AND (? IS NULL OR o.status = ?)
        AND (? = '' OR lower(o.title || ' ' || o.description) LIKE '%' || lower(?) || '%')
      ORDER BY COALESCE(o.updated_at, o.created_at) DESC LIMIT 100`)
      .bind(c.get('userId'), normalizedStatus, normalizedStatus, search, search).all<Record<string, unknown>>();
    return c.json(rows.results.map(recruiterOpportunityJson));
  });

  routes.post('/opportunities', async (c) => {
    const body = await readBody(c);
    const organizationId = String(body.organizationId ?? '');
    const organization = await c.env.DB.prepare('SELECT id, status FROM organizations WHERE id = ? AND EXISTS (SELECT 1 FROM organization_members WHERE organization_id = ? AND user_id = ?)')
      .bind(organizationId, organizationId, c.get('userId')).first<{ id: string; status: string }>();
    if (!organization) return fail(c, 403, 'You are not a member of this organization');
    const title = String(body.title ?? '').trim();
    const description = String(body.description ?? '').trim();
    if (title.length < 2 || title.length > 160 || description.length < 10 || description.length > 4000) return fail(c, 400, 'Opportunity details are invalid');
    const requiredWeight = Number(body.requiredWeight ?? 70);
    const preferredWeight = Number(body.preferredWeight ?? 20);
    const contextWeight = Number(body.contextWeight ?? 10);
    const matchThreshold = Number(body.matchThreshold ?? 60);
    if ([requiredWeight, preferredWeight, contextWeight, matchThreshold].some((value) => !Number.isInteger(value) || value < 0 || value > 100) || requiredWeight + preferredWeight + contextWeight !== 100) return fail(c, 400, 'Scoring weights must total 100');
    const opportunityId = id();
    const now = nowIso();
    const required = Array.isArray(body.requiredSkills) ? body.requiredSkills.map(String).map((item: string) => item.trim()).filter(Boolean) : [];
    const preferred = Array.isArray(body.preferredSkills) ? body.preferredSkills.map(String).map((item: string) => item.trim()).filter(Boolean) : [];
    await c.env.DB.prepare(`INSERT INTO opportunities(id, title, description, location, workplace, required_skills_json, preferred_skills_json,
      organization_name, organization_status, status, published_at, created_at, organization_id, created_by, required_weight,
      preferred_weight, context_weight, match_threshold, updated_at)
      SELECT ?, ?, ?, ?, ?, ?, ?, name, status, 'DRAFT', ?, ?, id, ?, ?, ?, ?, ?, ? FROM organizations WHERE id = ?`)
      .bind(opportunityId, title, description, String(body.location ?? '').trim() || null, String(body.workplace ?? '').trim() || null,
        JSON.stringify(required), JSON.stringify(preferred), now, now, c.get('userId'), requiredWeight, preferredWeight, contextWeight, matchThreshold, now, organizationId).run();
    const saved = await recruiterOpportunity(c.env.DB, opportunityId, c.get('userId'));
    await addOrganizationEvent(c.env, organizationId, 'opportunity.created', { opportunityId });
    await addRoleEvent(c.env, 'UNIVERSITY_ADMIN', 'recruiter.opportunity.created', { opportunityId });
    return c.json(recruiterOpportunityJson(saved!), 201);
  });

  routes.patch('/opportunities/:id', async (c) => {
    const opportunityId = c.req.param('id');
    const current = await recruiterOpportunity(c.env.DB, opportunityId, c.get('userId'));
    if (!current) return fail(c, 404, 'Opportunity not found');
    if (current.status === 'CLOSED') return fail(c, 400, 'Closed opportunities cannot be edited');
    const body = await readBody(c);
    const requiredWeight = Number(body.requiredWeight ?? current.required_weight ?? 70);
    const preferredWeight = Number(body.preferredWeight ?? current.preferred_weight ?? 20);
    const contextWeight = Number(body.contextWeight ?? current.context_weight ?? 10);
    const matchThreshold = Number(body.matchThreshold ?? current.match_threshold ?? 60);
    if (requiredWeight + preferredWeight + contextWeight !== 100 || [requiredWeight, preferredWeight, contextWeight, matchThreshold].some((value) => !Number.isInteger(value) || value < 0 || value > 100)) return fail(c, 400, 'Scoring weights must total 100');
    const next = {
      title: body.title === undefined ? current.title : String(body.title).trim(),
      description: body.description === undefined ? current.description : String(body.description).trim(),
      location: body.location === undefined ? current.location : String(body.location).trim() || null,
      workplace: body.workplace === undefined ? current.workplace : String(body.workplace).trim() || null,
      required: body.requiredSkills === undefined ? asArrayJson(current.required_skills_json) : (Array.isArray(body.requiredSkills) ? body.requiredSkills.map(String).map((item: string) => item.trim()).filter(Boolean) : []),
      preferred: body.preferredSkills === undefined ? asArrayJson(current.preferred_skills_json) : (Array.isArray(body.preferredSkills) ? body.preferredSkills.map(String).map((item: string) => item.trim()).filter(Boolean) : []),
    };
    if (String(next.title).length < 2 || String(next.description).length < 10) return fail(c, 400, 'Opportunity details are invalid');
    const now = nowIso();
    await c.env.DB.prepare(`UPDATE opportunities SET title=?, description=?, location=?, workplace=?, required_skills_json=?, preferred_skills_json=?,
      required_weight=?, preferred_weight=?, context_weight=?, match_threshold=?, updated_at=? WHERE id=?`)
      .bind(next.title, next.description, next.location, next.workplace, JSON.stringify(next.required), JSON.stringify(next.preferred), requiredWeight, preferredWeight, contextWeight, matchThreshold, now, opportunityId).run();
    await recordAudit(c, c.get('userId'), 'recruiter.opportunity.updated', opportunityId);
    await addOrganizationEvent(c.env, String(current.organization_id), 'opportunity.updated', { opportunityId });
    await addRoleEvent(c.env, 'UNIVERSITY_ADMIN', 'recruiter.opportunity.updated', { opportunityId });
    const saved = await recruiterOpportunity(c.env.DB, opportunityId, c.get('userId'));
    return c.json(recruiterOpportunityJson(saved!));
  });

  routes.patch('/opportunities/:id/publish', async (c) => {
    const opportunityId = c.req.param('id');
    const current = await recruiterOpportunity(c.env.DB, opportunityId, c.get('userId'));
    if (!current) return fail(c, 404, 'Opportunity not found');
    if (current.org_status !== 'VERIFIED') return fail(c, 403, 'University verification is required before publishing this opportunity');
    const now = nowIso();
    await c.env.DB.prepare("UPDATE opportunities SET status='PUBLISHED', published_at=?, updated_at=? WHERE id=?").bind(now, now, opportunityId).run();
    await recordAudit(c, c.get('userId'), 'recruiter.opportunity.published', opportunityId);
    await addOrganizationEvent(c.env, String(current.organization_id), 'opportunity.published', { opportunityId });
    await addRoleEvent(c.env, 'UNIVERSITY_ADMIN', 'recruiter.opportunity.published', { opportunityId });
    const saved = await recruiterOpportunity(c.env.DB, opportunityId, c.get('userId'));
    return c.json(recruiterOpportunityJson(saved!));
  });

  routes.patch('/opportunities/:id/close', async (c) => {
    const opportunityId = c.req.param('id');
    const current = await recruiterOpportunity(c.env.DB, opportunityId, c.get('userId'));
    if (!current) return fail(c, 404, 'Opportunity not found');
    const now = nowIso();
    await c.env.DB.prepare("UPDATE opportunities SET status='CLOSED', updated_at=? WHERE id=?").bind(now, opportunityId).run();
    await recordAudit(c, c.get('userId'), 'recruiter.opportunity.closed', opportunityId);
    await addOrganizationEvent(c.env, String(current.organization_id), 'opportunity.closed', { opportunityId });
    await addRoleEvent(c.env, 'UNIVERSITY_ADMIN', 'recruiter.opportunity.closed', { opportunityId });
    const saved = await recruiterOpportunity(c.env.DB, opportunityId, c.get('userId'));
    return c.json(recruiterOpportunityJson(saved!));
  });

  routes.get('/opportunities/:id/applications', async (c) => {
    const items = await recruiterApplications(c, c.req.param('id'));
    return items ? c.json(items) : fail(c, 404, 'Opportunity not found');
  });

  routes.patch('/applications/:id/status', async (c) => {
    const applicationId = c.req.param('id');
    const body = await readBody(c);
    const status = String(body.status ?? '');
    if (!['APPLIED', 'SHORTLISTED', 'REJECTED', 'WITHDRAWN'].includes(status)) return fail(c, 400, 'Application status is invalid');
    const application = await c.env.DB.prepare(`SELECT a.id, a.opportunity_id, a.learner_id FROM applications a
      WHERE a.id = ? AND EXISTS (SELECT 1 FROM opportunities o JOIN organization_members m ON m.organization_id=o.organization_id WHERE o.id=a.opportunity_id AND m.user_id=?)`)
      .bind(applicationId, c.get('userId')).first<{ id: string; opportunity_id: string; learner_id: string }>();
    if (!application) return fail(c, 404, 'Application not found');
    const now = nowIso();
    await c.env.DB.prepare('UPDATE applications SET status=?, updated_at=? WHERE id=?').bind(status, now, applicationId).run();
    await c.env.DB.prepare('INSERT INTO notifications(id,user_id,type,title,body,data_json,created_at) VALUES (?,?,?,?,?,?,?)')
      .bind(id(), application.learner_id, 'APPLICATION_STATUS', 'Application updated', `Your application status changed to ${status}.`, JSON.stringify({ applicationId, status }), now).run();
    await addEvent(c.env, application.learner_id, 'application.status.updated', { applicationId, status });
    await addEvent(c.env, application.learner_id, 'notification.created', { type: 'APPLICATION_STATUS', applicationId });
    const opportunityMeta = await c.env.DB.prepare('SELECT o.title, o.organization_id, org.name AS org_name FROM opportunities o LEFT JOIN organizations org ON org.id = o.organization_id WHERE o.id=?')
      .bind(application.opportunity_id).first<{ title: string | null; organization_id: string | null; org_name: string | null }>();
    const statusLabels: Record<string, string> = {
      APPLIED: 'Đã nộp hồ sơ',
      SHORTLISTED: 'Đã chọn vào vòng phỏng vấn',
      REJECTED: 'Chưa phù hợp ở đợt này',
      WITHDRAWN: 'Đã rút hồ sơ',
    };
    const oppTitle = opportunityMeta?.title || 'Hồ sơ ứng tuyển';
    const orgPrefix = opportunityMeta?.org_name ? `${opportunityMeta.org_name}: ` : '';
    c.executionCtx.waitUntil(sendPushToUser(c.env, application.learner_id, {
      title: `[Ứng tuyển] ${oppTitle}`,
      body: `${orgPrefix}${statusLabels[status] ?? status}`,
      data: { type: 'APPLICATION_STATUS', contentType: status, applicationId },
    }));
    if (opportunityMeta?.organization_id) await addOrganizationEvent(c.env, opportunityMeta.organization_id, 'application.updated', { applicationId, status });
    await recordAudit(c, c.get('userId'), 'recruiter.application.status.updated', applicationId, { status });
    const results = await recruiterApplications(c, application.opportunity_id);
    return c.json(results?.find((item: any) => item.id === applicationId) ?? { id: applicationId, status, updatedAt: now });
  });

  routes.post('/applications/:id/invite', async (c) => {
    const applicationId = c.req.param('id');
    const application = await c.env.DB.prepare(`SELECT a.id, a.opportunity_id, a.learner_id FROM applications a
      WHERE a.id = ? AND EXISTS (SELECT 1 FROM opportunities o JOIN organization_members m ON m.organization_id=o.organization_id WHERE o.id=a.opportunity_id AND m.user_id=?)`)
      .bind(applicationId, c.get('userId')).first<{ id: string; opportunity_id: string; learner_id: string }>();
    if (!application) return fail(c, 404, 'Application not found');
    const now = nowIso();
    await c.env.DB.prepare("UPDATE applications SET status='SHORTLISTED', updated_at=? WHERE id=?").bind(now, applicationId).run();
    await c.env.DB.prepare('INSERT INTO notifications(id,user_id,type,title,body,data_json,created_at) VALUES (?,?,?,?,?,?,?)')
      .bind(id(), application.learner_id, 'APPLICATION_STATUS', 'Interview invitation', 'A recruiter invited you to interview.', JSON.stringify({ applicationId, status: 'SHORTLISTED' }), now).run();
    await addEvent(c.env, application.learner_id, 'application.invited', { applicationId });
    await addEvent(c.env, application.learner_id, 'notification.created', { type: 'APPLICATION_STATUS', applicationId });
    const inviteMeta = await c.env.DB.prepare('SELECT o.title, o.organization_id, org.name AS org_name FROM opportunities o LEFT JOIN organizations org ON org.id = o.organization_id WHERE o.id=?')
      .bind(application.opportunity_id).first<{ title: string | null; organization_id: string | null; org_name: string | null }>();
    const inviteOppTitle = inviteMeta?.title || 'Vị trí ứng tuyển';
    const inviteOrgName = inviteMeta?.org_name || 'Nhà tuyển dụng';
    c.executionCtx.waitUntil(sendPushToUser(c.env, application.learner_id, {
      title: `[Mời phỏng vấn] ${inviteOppTitle}`,
      body: `${inviteOrgName} vừa mời bạn tham gia phỏng vấn. Chạm để xem chi tiết.`,
      data: { type: 'APPLICATION_STATUS', contentType: 'INTERVIEW_INVITE', applicationId },
    }));
    if (inviteMeta?.organization_id) await addOrganizationEvent(c.env, inviteMeta.organization_id, 'application.updated', { applicationId, status: 'SHORTLISTED' });
    const results = await recruiterApplications(c, application.opportunity_id);
    return c.json(results?.find((item: any) => item.id === applicationId) ?? { id: applicationId, status: 'SHORTLISTED', updatedAt: now });
  });

  routes.post('/conversations', async (c) => {
    const body = await readBody(c);
    const recruiterId = c.get('userId');
    const applicationId = typeof body.applicationId === 'string' ? body.applicationId : null;
    let learnerId = typeof body.participantId === 'string' ? body.participantId : null;
    let opportunityTitle: string | null = null;
    if (applicationId) {
      const application = await c.env.DB.prepare(`SELECT a.learner_id, o.title FROM applications a JOIN opportunities o ON o.id=a.opportunity_id
        WHERE a.id=? AND EXISTS (SELECT 1 FROM organization_members m WHERE m.organization_id=o.organization_id AND m.user_id=?)`)
        .bind(applicationId, recruiterId).first<{ learner_id: string; title: string }>();
      if (!application) return fail(c, 404, 'Application not found');
      learnerId = application.learner_id;
      opportunityTitle = application.title;
    }
    if (!learnerId) return fail(c, 400, 'A learner or application is required');
    const learner = await c.env.DB.prepare(`SELECT u.id, u.display_name, us.allow_recruiter_messages FROM users u
      LEFT JOIN user_settings us ON us.user_id=u.id WHERE u.id=? AND u.roles_json LIKE '%"LEARNER"%'`).bind(learnerId).first<{ id: string; display_name: string; allow_recruiter_messages: number | null }>();
    if (!learner || learner.allow_recruiter_messages === 0) return fail(c, 404, 'Learner is not available for recruiter messages');
    let conversation = applicationId
      ? await c.env.DB.prepare('SELECT id, recruiter_id FROM conversations WHERE application_id=?').bind(applicationId).first<{ id: string; recruiter_id: string | null }>()
      : await c.env.DB.prepare('SELECT id FROM conversations WHERE learner_id=? AND recruiter_id=? AND application_id IS NULL').bind(learnerId, recruiterId).first<{ id: string }>();
    if (conversation && 'recruiter_id' in conversation && conversation.recruiter_id && conversation.recruiter_id !== recruiterId) {
      return fail(c, 409, 'This application conversation belongs to another recruiter');
    }
    if (conversation && applicationId && 'recruiter_id' in conversation && !conversation.recruiter_id) {
      const now = nowIso();
      await c.env.DB.prepare('UPDATE conversations SET recruiter_id=?, recruiter_name=?, opportunity_title=?, updated_at=? WHERE id=? AND recruiter_id IS NULL')
        .bind(recruiterId, c.get('displayName'), opportunityTitle, now, conversation.id).run();
      const claimed = await c.env.DB.prepare('SELECT id FROM conversations WHERE id=? AND recruiter_id=?')
        .bind(conversation.id, recruiterId).first<{ id: string }>();
      if (!claimed) return fail(c, 409, 'This application conversation belongs to another recruiter');
    }
    if (!conversation) {
      const conversationId = id();
      const now = nowIso();
      await c.env.DB.prepare(`INSERT INTO conversations(id, learner_id, recruiter_id, application_id, opportunity_title, recruiter_name, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
        .bind(conversationId, learnerId, recruiterId, applicationId, opportunityTitle, c.get('displayName'), now, now).run();
      conversation = { id: conversationId };
      await addEvent(c.env, learnerId, 'conversation.created', { conversationId });
    }
    await addEvent(c.env, recruiterId, 'conversation.created', { conversationId: conversation.id });
    return c.json({ id: conversation.id, conversationId: conversation.id, learnerId, userId: recruiterId });
  });

  routes.get('/conversations', async (c) => {
    const rows = await c.env.DB.prepare(`SELECT c.*, learner.display_name AS learner_name, recruiter.display_name AS recruiter_display_name,
      a.status AS application_status, o.id AS opportunity_id, o.title AS opportunity_title, org.name AS organization_name
      FROM conversations c JOIN users learner ON learner.id=c.learner_id
      LEFT JOIN users recruiter ON recruiter.id=c.recruiter_id
      LEFT JOIN applications a ON a.id=c.application_id
      LEFT JOIN opportunities o ON o.id=a.opportunity_id
      LEFT JOIN organizations org ON org.id=o.organization_id
      WHERE c.recruiter_id=? ORDER BY c.updated_at DESC LIMIT 50`).bind(c.get('userId')).all<Record<string, unknown>>();
    const result = await Promise.all(rows.results.map(async (row) => {
      const messages = await c.env.DB.prepare('SELECT id,sender_id,body,attachments_json,created_at,read_at FROM messages WHERE conversation_id=? ORDER BY created_at DESC LIMIT 1').bind(row.id).all<Record<string, unknown>>();
      return {
        id: row.id, type: row.application_id ? 'APPLICATION' : 'DIRECT', applicationId: row.application_id,
        createdAt: row.created_at, updatedAt: row.updated_at,
        participants: [{ userId: row.learner_id, user: { id: row.learner_id, displayName: row.learner_name } }, { userId: c.get('userId'), user: { id: c.get('userId'), displayName: row.recruiter_display_name } }],
        messages: messages.results.map((message) => ({ id: message.id, senderId: message.sender_id, body: message.body, attachments: readJson(message.attachments_json as string | null, []), createdAt: message.created_at, readAt: message.read_at })),
        application: row.application_id ? { id: row.application_id, status: row.application_status, opportunity: { id: row.opportunity_id, title: row.opportunity_title, organization: { name: row.organization_name } } } : null,
      };
    }));
    return c.json(result);
  });

  routes.get('/conversations/:id/messages', async (c) => {
    const conversationId = c.req.param('id');
    const owned = await c.env.DB.prepare('SELECT id FROM conversations WHERE id=? AND recruiter_id=?').bind(conversationId, c.get('userId')).first<{ id: string }>();
    if (!owned) return fail(c, 404, 'Conversation not found');
    const since = c.req.query('since');
    const rows = since
      ? await c.env.DB.prepare('SELECT m.id,m.sender_id,m.sender_name,m.body,m.attachments_json,m.created_at,m.read_at FROM messages m WHERE m.conversation_id=? AND m.created_at>=? ORDER BY m.created_at').bind(conversationId, since).all<Record<string, unknown>>()
      : await c.env.DB.prepare('SELECT m.id,m.sender_id,m.sender_name,m.body,m.attachments_json,m.created_at,m.read_at FROM messages m WHERE m.conversation_id=? ORDER BY m.created_at').bind(conversationId).all<Record<string, unknown>>();
    return c.json(rows.results.map((row) => ({ id: row.id, conversationId, senderId: row.sender_id, sender: { id: row.sender_id, displayName: row.sender_name }, body: row.body, attachments: readJson(row.attachments_json as string | null, []), createdAt: row.created_at, readAt: row.read_at })));
  });

  routes.post('/conversations/:id/images', async (c) => {
    const recruiterId = c.get('userId');
    const conversationId = c.req.param('id');
    const conversation = await c.env.DB.prepare('SELECT id FROM conversations WHERE id=? AND recruiter_id=?')
      .bind(conversationId, recruiterId).first<{ id: string }>();
    if (!conversation) return fail(c, 404, 'Conversation not found');
    if (!c.env.IMGBB_API_KEY) return fail(c, 503, 'Image uploads are not configured');

    const contentLength = Number(c.req.header('content-length'));
    if (Number.isFinite(contentLength) && contentLength > MAX_CHAT_IMAGE_BYTES + 64 * 1024) {
      return fail(c, 413, 'Images must be 8 MiB or smaller');
    }
    let form: FormData;
    try {
      form = await c.req.formData();
    } catch {
      return fail(c, 400, 'An image file is required');
    }
    const image = form.get('image');
    if (!(image instanceof File)) return fail(c, 400, 'An image file is required');
    if (image.size === 0 || image.size > MAX_CHAT_IMAGE_BYTES) return fail(c, 413, 'Images must be 8 MiB or smaller');

    const bytes = new Uint8Array(await image.arrayBuffer());
    const format = chatImageFormat(bytes);
    if (!format) return fail(c, 400, 'Use a JPEG, PNG, WebP, or GIF image');
    const upload = new FormData();
    upload.append('key', c.env.IMGBB_API_KEY);
    upload.append('image', new Blob([bytes], { type: format.mime }), `chat-${id()}.${format.extension}`);

    let response: Response;
    try {
      response = await fetch('https://api.imgbb.com/1/upload', { method: 'POST', body: upload });
    } catch {
      console.error(JSON.stringify({ event: 'recruiter_chat_image_upload_unavailable', recruiterId }));
      return fail(c, 502, 'Image upload failed. Please try again.');
    }
    if (!response.ok) {
      console.error(JSON.stringify({ event: 'recruiter_chat_image_upload_failed', recruiterId, status: response.status }));
      return fail(c, 502, 'Image upload failed. Please try again.');
    }
    let result: { success?: boolean; data?: { url?: string; thumb?: { url?: string } } };
    try {
      result = await response.json() as typeof result;
    } catch {
      return fail(c, 502, 'Image upload failed. Please try again.');
    }
    const imageUrl = result.data?.url;
    const candidate = imageUrl ? [{ type: 'image', url: imageUrl, ...(result.data?.thumb?.url ? { thumbnailUrl: result.data.thumb.url } : {}) }] : [];
    const attachments = result.success ? parseMessageAttachments(candidate) : null;
    if (!attachments?.length) {
      console.error(JSON.stringify({ event: 'recruiter_chat_image_upload_rejected', recruiterId }));
      return fail(c, 502, 'Image upload failed. Please try again.');
    }
    return c.json(attachments[0], 201);
  });

  routes.post('/conversations/:id/messages', async (c) => {
    const conversationId = c.req.param('id');
    const recruiterId = c.get('userId');
    const conversation = await c.env.DB.prepare('SELECT id, learner_id FROM conversations WHERE id=? AND recruiter_id=?').bind(conversationId, recruiterId).first<{ id: string; learner_id: string }>();
    if (!conversation) return fail(c, 404, 'Conversation not found');
    const learnerSettings = await c.env.DB.prepare('SELECT allow_recruiter_messages FROM user_settings WHERE user_id=?').bind(conversation.learner_id).first<{ allow_recruiter_messages: number | null }>();
    if (learnerSettings?.allow_recruiter_messages === 0) return fail(c, 403, 'Learner is not accepting recruiter messages');
    const body = await readBody(c);
    const text = String(body.body ?? '').trim().slice(0, 4000);
    const attachments = parseMessageAttachments(body.attachments);
    if (!attachments) return fail(c, 400, 'Message attachments are invalid');
    if (!text && attachments.length === 0) return fail(c, 400, 'Message cannot be empty');
    const messageId = id();
    const now = nowIso();
    await c.env.DB.batch([
      c.env.DB.prepare('INSERT INTO messages(id,conversation_id,sender_id,sender_name,body,attachments_json,created_at) VALUES (?,?,?,?,?,?,?)').bind(messageId, conversationId, recruiterId, c.get('displayName'), text, JSON.stringify(attachments), now),
      c.env.DB.prepare('UPDATE conversations SET updated_at=? WHERE id=?').bind(now, conversationId),
      c.env.DB.prepare('INSERT INTO notifications(id,user_id,type,title,body,data_json,created_at) VALUES (?,?,?,?,?,?,?)').bind(id(), conversation.learner_id, 'MESSAGE', 'New recruiter message', (text || 'Image').slice(0, 180), JSON.stringify({ conversationId }), now),
    ]);
    await addEvent(c.env, conversation.learner_id, 'message.created', { conversationId, messageId });
    await addEvent(c.env, conversation.learner_id, 'notification.created', { type: 'MESSAGE', conversationId });
    await addEvent(c.env, recruiterId, 'message.created', { conversationId, messageId });
    const preview = formatMessagePushPreview(text, attachments.length);
    const senderName = c.get('displayName') || 'Nhà tuyển dụng';
    c.executionCtx.waitUntil(sendPushToUser(c.env, conversation.learner_id, {
      title: `${preview.contentTypeLabel} · ${senderName}`,
      body: preview.preview,
      image: attachments[0]?.thumbnailUrl ?? attachments[0]?.url,
      data: { type: 'MESSAGE', contentType: preview.contentType, conversationId },
    }));
    return c.json({ id: messageId, conversationId, senderId: recruiterId, sender: { id: recruiterId, displayName: c.get('displayName') }, body: text, attachments, createdAt: now, readAt: null }, 201);
  });

  routes.patch('/conversations/:id/read', async (c) => {
    const conversationId = c.req.param('id');
    const recruiterId = c.get('userId');
    const owned = await c.env.DB.prepare('SELECT id, learner_id FROM conversations WHERE id=? AND recruiter_id=?').bind(conversationId, recruiterId).first<{ id: string; learner_id: string }>();
    if (!owned) return fail(c, 404, 'Conversation not found');
    const now = nowIso();
    await c.env.DB.batch([
      c.env.DB.prepare('UPDATE conversations SET recruiter_last_read_at=? WHERE id=?').bind(now, conversationId),
      c.env.DB.prepare('UPDATE messages SET read_at=? WHERE conversation_id=? AND sender_id!=? AND read_at IS NULL').bind(now, conversationId, recruiterId),
      c.env.DB.prepare("UPDATE notifications SET read_at=COALESCE(read_at,?) WHERE user_id=? AND type='MESSAGE' AND json_extract(data_json,'$.conversationId')=?").bind(now, recruiterId, conversationId),
    ]);
    await addEvent(c.env, recruiterId, 'conversation.read', { conversationId });
    await addEvent(c.env, recruiterId, 'notification.read', { conversationId, type: 'MESSAGE' });
    await addEvent(c.env, owned.learner_id, 'conversation.read', { conversationId });
    return c.json({ conversationId, userId: recruiterId, lastReadAt: now });
  });

  return routes;
}

async function adminActivity(db: D1Database, days: number) {
  const start = new Date();
  start.setUTCHours(0, 0, 0, 0);
  start.setUTCDate(start.getUTCDate() - days + 1);
  const rows = await db.prepare(`SELECT date(s.updated_at) AS day,
      SUM(CASE WHEN s.status='COMPLETED' THEN 1 ELSE 0 END) AS completed,
      SUM(CASE WHEN e.status='SUCCEEDED' THEN 1 ELSE 0 END) AS evaluated,
      AVG(CASE WHEN e.status='SUCCEEDED' THEN e.score END) AS average
    FROM practice_sessions s LEFT JOIN practice_evaluations e ON e.session_id=s.id
    WHERE s.updated_at>=? GROUP BY date(s.updated_at)`).bind(start.toISOString()).all<{ day: string; completed: number; evaluated: number; average: number | null }>();
  const byDay = new Map(rows.results.map((row) => [row.day, row]));
  return Array.from({ length: days }, (_, offset) => {
    const date = new Date(start);
    date.setUTCDate(start.getUTCDate() + offset);
    const key = date.toISOString().slice(0, 10);
    const row = byDay.get(key);
    return { date: key, completedSessions: row?.completed ?? 0, evaluationsSucceeded: row?.evaluated ?? 0, averageScore: row?.average == null ? null : Math.round(row.average * 10) / 10 };
  });
}

async function adminLearners(db: D1Database, search: string, limit: number) {
  const rows = await db.prepare(`SELECT id,email,display_name,created_at,updated_at FROM users
    WHERE roles_json LIKE '%\"LEARNER\"%' AND (?='' OR lower(email || ' ' || display_name) LIKE '%' || lower(?) || '%')
    ORDER BY updated_at DESC LIMIT ?`).bind(search, search, limit).all<Record<string, unknown>>();
  return Promise.all(rows.results.map(async (user) => {
    const [stats, media, coaching] = await Promise.all([
      db.prepare(`SELECT COUNT(*) AS sessions,
          SUM(CASE WHEN s.status='COMPLETED' THEN 1 ELSE 0 END) AS completed,
          AVG(CASE WHEN e.status='SUCCEEDED' THEN e.score END) AS average,
          MAX(CASE WHEN e.status='SUCCEEDED' THEN e.score END) AS best,
          MAX(s.updated_at) AS last_active
        FROM practice_sessions s LEFT JOIN practice_evaluations e ON e.session_id=s.id WHERE s.owner_id=?`).bind(user.id)
        .first<{ sessions: number; completed: number | null; average: number | null; best: number | null; last_active: string | null }>(),
      db.prepare("SELECT COUNT(*) AS count, SUM(CASE WHEN status='ANALYZED' THEN 1 ELSE 0 END) AS analyzed FROM media_captures WHERE owner_id=?")
        .bind(user.id).first<{ count: number; analyzed: number | null }>(),
      db.prepare("SELECT COUNT(*) AS count FROM practice_sessions WHERE owner_id=? AND coaching_status!='PENDING'")
        .bind(user.id).first<{ count: number }>(),
    ]);
    const average = stats?.average == null ? null : Math.round(stats.average * 10) / 10;
    return {
      id: user.id, displayName: user.display_name, email: user.email, createdAt: user.created_at,
      lastActiveAt: stats?.last_active ?? user.updated_at, sessions: stats?.sessions ?? 0, completedSessions: stats?.completed ?? 0,
      averageScore: average, bestScore: stats?.best ?? null,
      mediaCaptures: media?.count ?? 0, analyzedMedia: media?.analyzed ?? 0,
      mediaReadiness: (media?.analyzed ?? 0) > 0 ? 'READY' : (media?.count ?? 0) > 0 ? 'INSUFFICIENT_DATA' : 'PENDING',
      coachingStatus: (coaching?.count ?? 0) > 0 ? 'READY' : 'PENDING',
      confidence: null,
    };
  }));
}

export function createAdminRoutes() {
  const routes = new Hono<AppEnv>();
  routes.use('*', requireRole('UNIVERSITY_ADMIN'));

  routes.get('/recruiters', async (c) => {
    const requestedStatus = c.req.query('status') ?? '';
    const status = ['PENDING', 'ACTIVE'].includes(requestedStatus) ? requestedStatus : null;
    const search = (c.req.query('search') ?? '').trim();
    const rows = await c.env.DB.prepare(`SELECT id,email,display_name,account_status,created_at FROM users
      WHERE roles_json LIKE '%"RECRUITER"%' AND (? IS NULL OR account_status=?)
        AND (?='' OR lower(email || ' ' || display_name) LIKE '%' || lower(?) || '%')
      ORDER BY CASE account_status WHEN 'PENDING' THEN 0 ELSE 1 END, created_at DESC LIMIT 100`)
      .bind(status, status, search, search).all<Record<string, unknown>>();
    return c.json(rows.results.map((row) => ({
      id: String(row.id), email: String(row.email), displayName: String(row.display_name),
      status: String(row.account_status), createdAt: String(row.created_at),
    })));
  });

  routes.post('/recruiters/:id/activate', async (c) => {
    const recruiterId = c.req.param('id');
    const recruiter = await c.env.DB.prepare(`SELECT id,email,display_name,account_status,created_at FROM users
      WHERE id=? AND roles_json LIKE '%"RECRUITER"%'`).bind(recruiterId)
      .first<{ id: string; email: string; display_name: string; account_status: string; created_at: string }>();
    if (!recruiter) return fail(c, 404, 'Recruiter account not found');
    if (recruiter.account_status === 'PENDING') {
      const now = nowIso();
      await c.env.DB.batch([
        c.env.DB.prepare("UPDATE users SET account_status='ACTIVE',updated_at=? WHERE id=? AND account_status='PENDING'").bind(now, recruiterId),
        c.env.DB.prepare('INSERT INTO notifications(id,user_id,type,title,body,data_json,created_at) VALUES (?,?,?,?,?,?,?)')
          .bind(id(), recruiterId, 'RECRUITER_ACCESS_ACTIVATED', 'Recruiter account activated', 'You can now sign in to the recruiter workspace.', JSON.stringify({ recruiterId }), now),
      ]);
      await recordAudit(c, c.get('userId'), 'admin.recruiter.activated', recruiterId, { email: recruiter.email });
      await addEvent(c.env, recruiterId, 'recruiter.account.activated', { recruiterId });
      recruiter.account_status = 'ACTIVE';
    }
    return c.json({ id: recruiter.id, email: recruiter.email, displayName: recruiter.display_name, status: recruiter.account_status, createdAt: recruiter.created_at });
  });

  routes.get('/analytics/overview', async (c) => {
    const queries = await Promise.all([
      c.env.DB.prepare("SELECT COUNT(*) AS count FROM users WHERE roles_json LIKE '%\"LEARNER\"%'").first<{ count: number }>(),
      c.env.DB.prepare("SELECT COUNT(*) AS count FROM practice_sessions WHERE status='COMPLETED'").first<{ count: number }>(),
      c.env.DB.prepare("SELECT COUNT(*) AS count FROM documents WHERE extraction_status='READY'").first<{ count: number }>(),
      c.env.DB.prepare("SELECT COUNT(*) AS count, AVG(score) AS average FROM practice_evaluations WHERE status='SUCCEEDED'").first<{ count: number; average: number | null }>(),
      c.env.DB.prepare("SELECT COUNT(*) AS count FROM media_captures").first<{ count: number }>(),
      c.env.DB.prepare("SELECT COUNT(*) AS count FROM media_captures WHERE status='ANALYZED'").first<{ count: number }>(),
      c.env.DB.prepare("SELECT COUNT(*) AS count, SUM(CASE WHEN coaching_status IN ('READY', 'SUCCEEDED') THEN 1 ELSE 0 END) AS ready FROM practice_sessions WHERE coaching_status!='PENDING'").first<{ count: number; ready: number | null }>(),
      c.env.DB.prepare(`SELECT COUNT(*) AS count, SUM(CASE WHEN status='FAILED' THEN 1 ELSE 0 END) AS failures,
          AVG(latency_ms) AS average_latency, SUM(cost_micros) AS known_cost, SUM(CASE WHEN cost_micros IS NULL THEN 1 ELSE 0 END) AS unknown_cost
        FROM ai_runs`).first<{ count: number; failures: number | null; average_latency: number | null; known_cost: number | null; unknown_cost: number | null }>(),
      c.env.DB.prepare(`SELECT COUNT(*) AS count FROM practice_sessions s
        JOIN session_answers a ON a.session_id=s.id JOIN user_settings u ON u.user_id=s.owner_id
        WHERE s.status='COMPLETED' AND u.research_data_consent=1 AND u.research_consent_version='research.v1'`).first<{ count: number }>(),
      c.env.DB.prepare(`SELECT COUNT(*) AS count FROM media_captures m JOIN user_settings u ON u.user_id=m.owner_id
        WHERE m.status='ANALYZED' AND u.research_data_consent=1 AND u.research_consent_version='research.v1'`).first<{ count: number }>(),
      c.env.DB.prepare(`SELECT
          SUM(CASE WHEN json_valid(p.coaching_summary_json) AND json_type(p.coaching_summary_json,'$.voice')='object' THEN 1 ELSE 0 END) AS voice_count,
          SUM(CASE WHEN json_valid(p.coaching_summary_json) AND json_type(p.coaching_summary_json,'$.nonVerbal')='object'
            AND json_extract(p.coaching_summary_json,'$.facialScoringConsentVersion')='facial-scoring-consent.v2'
            AND u.facial_scoring_consent=1 AND u.facial_scoring_consent_version='facial-scoring-consent.v2' THEN 1 ELSE 0 END) AS face_count
        FROM practice_sessions p JOIN user_settings u ON u.user_id=p.owner_id
        WHERE p.status='COMPLETED' AND p.coaching_summary_json IS NOT NULL
          AND u.research_data_consent=1 AND u.research_consent_version='research.v1'`)
        .first<{ voice_count: number | null; face_count: number | null }>(),
    ]);
    return c.json({
      activeLearners: queries[0]?.count ?? 0,
      completedSessions: queries[1]?.count ?? 0,
      documentsProcessed: queries[2]?.count ?? 0,
      evaluationsSucceeded: queries[3]?.count ?? 0,
      averageScore: queries[3]?.average == null ? null : Math.round(queries[3].average * 10) / 10,
      mediaCaptures: queries[4]?.count ?? 0,
      mediaAnalyzed: queries[5]?.count ?? 0,
      coachingSessions: queries[6]?.count ?? 0,
      coachingReady: queries[6]?.ready ?? 0,
      aiRuns: queries[7]?.count ?? 0,
      aiFailures: queries[7]?.failures ?? 0,
      aiAverageLatencyMs: queries[7]?.average_latency == null ? null : Math.round(queries[7].average_latency),
      aiCostMicros: (queries[7]?.unknown_cost ?? 0) > 0 ? null : queries[7]?.known_cost ?? 0,
      researchExamples: queries[8]?.count ?? 0,
      mediaLabelQueueSize: (queries[9]?.count ?? 0) + (queries[10]?.voice_count ?? 0) + (queries[10]?.face_count ?? 0),
    });
  });

  const clampInt = (value: unknown, fallback: number, min: number, max: number) => {
    const parsed = Number(value);
    if (!Number.isFinite(parsed)) return fallback;
    return Math.max(min, Math.min(max, Math.trunc(parsed)));
  };

  routes.get('/analytics/activity', async (c) => {
    const days = clampInt(c.req.query('days'), 30, 1, 90);
    return c.json(await adminActivity(c.env.DB, days));
  });

  routes.get('/analytics/overview/export', async (c) => {
    const days = clampInt(c.req.query('days'), 30, 1, 90);
    const rows = await adminActivity(c.env.DB, days);
    const csv = ['date,completedSessions,evaluationsSucceeded,averageScore', ...rows.map((row) => [row.date, row.completedSessions, row.evaluationsSucceeded, row.averageScore ?? ''].join(','))].join('\n') + '\n';
    return new Response(csv, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="interview-ai-overview.csv"' } });
  });

  routes.get('/analytics/learners', async (c) => {
    const search = (c.req.query('search') ?? '').trim();
    const limit = clampInt(c.req.query('limit'), 100, 1, 100);
    return c.json(await adminLearners(c.env.DB, search, limit));
  });

  routes.get('/analytics/learners/export', async (c) => {
    const search = (c.req.query('search') ?? '').trim();
    const limit = clampInt(c.req.query('limit'), 100, 1, 100);
    const items = await adminLearners(c.env.DB, search, limit);
    const fields = ['displayName', 'email', 'createdAt', 'lastActiveAt', 'sessions', 'completedSessions', 'averageScore', 'bestScore', 'confidence', 'mediaCaptures', 'analyzedMedia', 'mediaReadiness', 'coachingStatus'] as const;
    const csv = [fields.join(','), ...items.map((item) => fields.map((field) => csvEscape(item[field])).join(','))].join('\n') + '\n';
    return new Response(csv, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="interview-ai-learners.csv"' } });
  });

  routes.get('/analytics/leaderboard', async (c) => {
    const limit = clampInt(c.req.query('limit'), 20, 1, 100);
    const learners = await adminLearners(c.env.DB, '', 100);
    return c.json(learners.filter((learner) => learner.averageScore !== null)
      .sort((left, right) => (right.averageScore ?? 0) - (left.averageScore ?? 0) || right.completedSessions - left.completedSessions)
      .slice(0, limit).map((learner, index) => ({ ...learner, rank: index + 1 })));
  });

  routes.get('/opportunities', async (c) => {
    const requestedStatus = c.req.query('status') ?? '';
    const status = ['DRAFT', 'PUBLISHED', 'CLOSED'].includes(requestedStatus) ? requestedStatus : null;
    const search = (c.req.query('search') ?? '').trim();
    const rows = await c.env.DB.prepare(`SELECT o.*, org.id AS org_id, org.name AS org_name, org.slug AS org_slug,
        org.status AS org_status, (SELECT COUNT(*) FROM applications a WHERE a.opportunity_id=o.id) AS application_count
      FROM opportunities o LEFT JOIN organizations org ON org.id=o.organization_id
      WHERE (? IS NULL OR o.status=?) AND (?='' OR lower(o.title || ' ' || o.description || ' ' || COALESCE(org.name,o.organization_name)) LIKE '%' || lower(?) || '%')
      ORDER BY COALESCE(o.updated_at,o.created_at) DESC LIMIT ?`)
      .bind(status, status, search, search, clampInt(c.req.query('limit'), 100, 1, 100))
      .all<Record<string, unknown>>();
    return c.json(rows.results.map((row) => ({
      id: row.id,
      title: row.title,
      description: row.description,
      location: row.location ?? null,
      workplace: row.workplace ?? null,
      status: row.status,
      requiredSkills: asArrayJson(row.required_skills_json),
      preferredSkills: asArrayJson(row.preferred_skills_json),
      requiredWeight: Number(row.required_weight ?? 70),
      preferredWeight: Number(row.preferred_weight ?? 20),
      contextWeight: Number(row.context_weight ?? 10),
      matchThreshold: Number(row.match_threshold ?? 60),
      publishedAt: row.status === 'PUBLISHED' ? row.published_at ?? null : null,
      organization: {
        id: String(row.org_id ?? ''),
        name: row.org_name ?? row.organization_name,
        slug: row.org_slug ?? null,
        status: row.org_status ?? row.organization_status,
      },
      applicationCount: Number(row.application_count ?? 0),
      createdAt: row.created_at,
      updatedAt: row.updated_at ?? row.created_at,
    })));
  });

  routes.patch('/opportunities/:id/status', async (c) => {
    const opportunityId = c.req.param('id');
    const body = await readBody(c);
    const status = String(body.status ?? '');
    if (!['PUBLISHED', 'CLOSED'].includes(status)) return fail(c, 400, 'Opportunity status is invalid');
    const current = await c.env.DB.prepare(`SELECT o.id, o.organization_id, o.organization_status, org.status AS org_status
      FROM opportunities o LEFT JOIN organizations org ON org.id=o.organization_id WHERE o.id=?`)
      .bind(opportunityId).first<{ id: string; organization_id: string | null; organization_status: string; org_status: string | null }>();
    if (!current) return fail(c, 404, 'Opportunity not found');
    if (status === 'PUBLISHED' && (current.org_status ?? current.organization_status) !== 'VERIFIED') {
      return fail(c, 403, 'The organization must be verified before this opportunity can be published');
    }
    const now = nowIso();
    await c.env.DB.prepare(status === 'PUBLISHED'
      ? "UPDATE opportunities SET status='PUBLISHED', published_at=?, updated_at=? WHERE id=?"
      : "UPDATE opportunities SET status='CLOSED', updated_at=? WHERE id=?")
      .bind(...(status === 'PUBLISHED' ? [now, now, opportunityId] : [now, opportunityId])).run();
    await recordAudit(c, c.get('userId'), 'admin.opportunity.status.updated', opportunityId, { status });
    if (current.organization_id) {
      const eventType = status === 'PUBLISHED' ? 'opportunity.published' : 'opportunity.closed';
      await addOrganizationEvent(c.env, current.organization_id, eventType, { opportunityId, status });
    }
    return c.json({ id: opportunityId, status, updatedAt: now });
  });

  routes.get('/analytics/organizations', async (c) => {
    const status = c.req.query('status');
    const rows = await c.env.DB.prepare(`SELECT o.*,
      (SELECT COUNT(*) FROM organization_members m WHERE m.organization_id=o.id) AS members,
      (SELECT COUNT(*) FROM opportunities p WHERE p.organization_id=o.id) AS opportunities
      FROM organizations o WHERE (? IS NULL OR o.status=?) ORDER BY o.created_at DESC LIMIT ?`)
      .bind(status || null, status || null, clampInt(c.req.query('limit'), 100, 1, 100))
      .all<OrganizationRow & { members: number; opportunities: number }>();
    return c.json(rows.results.map((row) => ({ ...organizationJson(row), _count: { members: row.members, opportunities: row.opportunities } })));
  });

  routes.patch('/analytics/organizations/:id/status', async (c) => {
    const organizationId = c.req.param('id');
    const body = await readBody(c);
    const status = String(body.status ?? '');
    if (!['PENDING', 'VERIFIED', 'SUSPENDED'].includes(status)) return fail(c, 400, 'Organization status is invalid');
    const organization = await c.env.DB.prepare('SELECT * FROM organizations WHERE id=?').bind(organizationId).first<OrganizationRow>();
    if (!organization) return fail(c, 404, 'Organization not found');
    const now = nowIso();
    await c.env.DB.batch([
      c.env.DB.prepare('UPDATE organizations SET status=?, updated_at=? WHERE id=?').bind(status, now, organizationId),
      c.env.DB.prepare('UPDATE opportunities SET organization_status=?, updated_at=? WHERE organization_id=?').bind(status, now, organizationId),
    ]);
    const members = await c.env.DB.prepare('SELECT user_id FROM organization_members WHERE organization_id=?').bind(organizationId).all<{ user_id: string }>();
    if (members.results.length) {
      await c.env.DB.batch(members.results.map((member) =>
        c.env.DB.prepare('INSERT INTO notifications(id,user_id,type,title,body,data_json,created_at) VALUES (?,?,?,?,?,?,?)')
          .bind(id(), member.user_id, 'ORGANIZATION_STATUS', 'Organization status updated', `Organization status changed to ${status}.`, JSON.stringify({ organizationId, status }), now)));
    }
    await Promise.all([
      ...members.results.flatMap((member) => [
        addEvent(c.env, member.user_id, 'notification.created', { type: 'ORGANIZATION_STATUS', organizationId }),
        addEvent(c.env, member.user_id, 'organization.status.updated', { organizationId, status }),
      ]),
      addRoleEvent(c.env, 'UNIVERSITY_ADMIN', 'organization.status.updated', { organizationId, status }),
    ]);
    await recordAudit(c, c.get('userId'), 'admin.organization.status.updated', organizationId, { status });
    return c.json(organizationJson({ ...organization, status, updated_at: now }));
  });

  routes.get('/audit', async (c) => {
    const limit = clampInt(c.req.query('limit'), 100, 1, 200);
    const action = c.req.query('action') ?? null;
    const rows = await c.env.DB.prepare(`SELECT a.*, u.email AS actor_email, u.display_name AS actor_name FROM audit_logs a
      LEFT JOIN users u ON u.id=a.actor_id WHERE (? IS NULL OR a.action=?) ORDER BY a.created_at DESC LIMIT ?`)
      .bind(action, action, limit).all<Record<string, unknown>>();
    return c.json(rows.results.map((row) => ({
      id: row.id, actorId: row.actor_id, action: row.action, target: row.target, requestId: row.request_id,
      result: row.result, metadata: asObjectJson(row.metadata_json), createdAt: row.created_at,
      actor: row.actor_id ? { id: row.actor_id, email: row.actor_email, displayName: row.actor_name } : null,
    })));
  });

  routes.get('/audit/export', async (c) => {
    const limit = clampInt(c.req.query('limit'), 200, 1, 200);
    const action = c.req.query('action') ?? null;
    const rows = await c.env.DB.prepare(`SELECT a.*, u.email AS actor_email, u.display_name AS actor_name FROM audit_logs a
      LEFT JOIN users u ON u.id=a.actor_id WHERE (? IS NULL OR a.action=?) ORDER BY a.created_at DESC LIMIT ?`)
      .bind(action, action, limit).all<Record<string, unknown>>();
    const fields = ['createdAt', 'action', 'actorEmail', 'actorName', 'target', 'result', 'metadata'];
    const csv = [fields.join(','), ...rows.results.map((row) => [row.created_at, row.action, row.actor_email, row.actor_name, row.target, row.result, row.metadata_json].map(csvEscape).join(','))].join('\n') + '\n';
    return new Response(csv, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="interview-ai-audit.csv"' } });
  });

  routes.get('/i18n/catalogs', async (c) => {
    const rows = await c.env.DB.prepare('SELECT locale,name,entries_json,is_active,version,updated_at FROM translation_catalogs ORDER BY locale').all<Record<string, unknown>>();
    return c.json(rows.results.map((row) => ({ locale: row.locale, name: row.name, keyCount: Object.keys(readJson<Record<string, string>>(row.entries_json as string, {})).length, isActive: Boolean(row.is_active), version: row.version, updatedAt: row.updated_at })));
  });

  routes.post('/i18n/catalogs/import', async (c) => {
    const body = await readBody(c);
    const locale = String(body.locale ?? '').trim().toLowerCase();
    const name = String(body.name ?? '').trim();
    const entries = body.entries && typeof body.entries === 'object' && !Array.isArray(body.entries) ? body.entries as Record<string, unknown> : null;
    if (!/^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/u.test(locale) || !name || !entries || Object.entries(entries).some(([key, value]) => !key.trim() || typeof value !== 'string')) return fail(c, 400, 'Translation catalog is invalid');
    const values = Object.fromEntries(Object.entries(entries).map(([key, value]) => [key.trim(), String(value).trim()]));
    const now = nowIso();
    await c.env.DB.prepare(`INSERT INTO translation_catalogs(locale,name,entries_json,is_active,version,updated_at) VALUES (?,?,?,1,1,?)
      ON CONFLICT(locale) DO UPDATE SET name=excluded.name,entries_json=excluded.entries_json,is_active=1,version=translation_catalogs.version+1,updated_at=excluded.updated_at`)
      .bind(locale, name, JSON.stringify(values), now).run();
    const saved = await c.env.DB.prepare('SELECT version FROM translation_catalogs WHERE locale=?').bind(locale).first<{ version: number }>();
    await recordAudit(c, c.get('userId'), 'admin.i18n.catalog.imported', locale, { entries: Object.keys(values).length, sourceFile: body.sourceFile ?? null });
    return c.json({ locale, name, version: saved?.version ?? 1, entries: values, updatedAt: now }, 201);
  });

  routes.get('/analytics/ai-dataset/export', async (c) => {
    const limit = clampInt(c.req.query('limit'), 5000, 1, 5000);
    const output = [JSON.stringify({ type: 'manifest', datasetVersion: 'research.v1', generatedAt: nowIso(), sessions: 0, examples: 0 })];
    const rows = await c.env.DB.prepare(`SELECT s.id AS session_id,s.owner_id,q.prompt,q.category,q.difficulty,q.question_order,a.response,e.score,e.feedback_json,
        us.research_consent_version,us.research_consented_at
      FROM practice_sessions s JOIN question_sets qs ON qs.id=s.question_set_id
      JOIN session_answers a ON a.session_id=s.id JOIN questions q ON q.id=a.question_id
      LEFT JOIN practice_evaluations e ON e.session_id=s.id
      JOIN user_settings us ON us.user_id=s.owner_id
      WHERE s.status='COMPLETED' AND us.research_data_consent=1 AND us.research_consent_version='research.v1'
      ORDER BY s.completed_at ASC LIMIT ?`)
      .bind(limit).all<Record<string, unknown>>();
    if (rows.results.length) {
      for (const row of rows.results) output.push(JSON.stringify({ type: 'answer', exampleId: `${row.session_id}:${row.question_order}`, learnerRef: String(row.owner_id).slice(0, 12), prompt: row.prompt, category: row.category, difficulty: row.difficulty, response: row.response, score: row.score, evaluation: asObjectJson(row.feedback_json), consentVersion: row.research_consent_version, consentedAt: row.research_consented_at }));
      output[0] = JSON.stringify({ type: 'manifest', datasetVersion: 'research.v1', generatedAt: nowIso(), sessions: new Set(rows.results.map((row) => row.session_id)).size, examples: rows.results.length });
    }
    await recordAudit(c, c.get('userId'), 'admin.ai_dataset.exported', null, { examples: Math.max(0, output.length - 1) });
    return new Response(`${output.join('\n')}\n`, { headers: { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Content-Disposition': 'attachment; filename="interview-ai-research-v1.ndjson"' } });
  });

  routes.get('/analytics/ai-dataset/media-label-queue', async (c) => {
    const limit = clampInt(c.req.query('limit'), 100, 1, 100);
    const rows = await c.env.DB.prepare(`SELECT m.id,m.owner_id,m.session_id,m.modality,m.status,m.analysis_json,m.consent_version,m.consented_at,m.created_at
      FROM media_captures m JOIN user_settings s ON s.user_id=m.owner_id
      WHERE m.status='ANALYZED' AND s.research_data_consent=1 AND s.research_consent_version='research.v1' ORDER BY m.created_at DESC LIMIT ?`).bind(limit).all<Record<string, unknown>>();
    const practiceRows = await c.env.DB.prepare(`SELECT p.id,p.coaching_summary_json,p.feature_set_version,p.device_model_version,p.completed_at,
        u.research_consent_version,u.research_consented_at,u.facial_scoring_consent,u.facial_scoring_consent_version
      FROM practice_sessions p JOIN user_settings u ON u.user_id=p.owner_id
      WHERE p.status='COMPLETED' AND p.coaching_summary_json IS NOT NULL
        AND u.research_data_consent=1 AND u.research_consent_version='research.v1'
      ORDER BY p.completed_at DESC LIMIT ?`).bind(limit).all<Record<string, unknown>>();
    const queue: Array<{ createdAt: string; record: Record<string, unknown> }> = [];
    for (const row of rows.results) {
      queue.push({ createdAt: String(row.created_at), record: {
        type: 'uploaded_media', sampleId: await sampleFingerprint(`media:${row.id}`), modality: row.modality,
        status: 'PENDING_LABEL', analysis: safeMediaAnalysis(asObjectJson(row.analysis_json)), consentVersion: row.consent_version,
        consentedAt: row.consented_at, createdAt: row.created_at,
      } });
    }
    for (const row of practiceRows.results) {
      const summary = asObjectJson(row.coaching_summary_json) ?? {};
      const voice = numericMetrics(summary.voice, ['speakingRateWpm', 'pauseRatio', 'fillerRate']);
      const facialAllowed = row.facial_scoring_consent === 1 && row.facial_scoring_consent_version === 'facial-scoring-consent.v2' && summary.facialScoringConsentVersion === 'facial-scoring-consent.v2';
      const face = facialAllowed ? numericMetrics(summary.nonVerbal, ['eyeContactRatio', 'headPoseStability', 'expressionRange']) : null;
      const createdAt = String(row.completed_at ?? '');
      if (voice) queue.push({ createdAt, record: {
        type: 'practice_signal', sampleId: await sampleFingerprint(`practice:${row.id}:voice`), modality: 'VOICE_AGGREGATE',
        status: 'PENDING_LABEL', features: voice, featureSetVersion: String(summary.featureSetVersion ?? row.feature_set_version ?? 'unknown').slice(0, 80),
        consentVersion: row.research_consent_version, consentedAt: row.research_consented_at, createdAt,
      } });
      if (face) queue.push({ createdAt, record: {
        type: 'practice_signal', sampleId: await sampleFingerprint(`practice:${row.id}:face`), modality: 'FACE_AGGREGATE',
        status: 'PENDING_LABEL', features: face, featureSetVersion: String(summary.featureSetVersion ?? row.feature_set_version ?? 'unknown').slice(0, 80),
        consentVersion: row.research_consent_version, facialConsentVersion: row.facial_scoring_consent_version,
        consentedAt: row.research_consented_at, createdAt,
      } });
    }
    queue.sort((left, right) => right.createdAt.localeCompare(left.createdAt));
    const output = queue.slice(0, limit).map((item) => JSON.stringify(item.record));
    await recordAudit(c, c.get('userId'), 'admin.media_label_queue.exported', null, { samples: output.length, practiceSignals: queue.filter((item) => item.record.type === 'practice_signal').length });
    return new Response(output.length ? `${output.join('\n')}\n` : '', { headers: { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Content-Disposition': 'attachment; filename="interview-ai-media-label-queue.ndjson"' } });
  });

  return routes;
}
