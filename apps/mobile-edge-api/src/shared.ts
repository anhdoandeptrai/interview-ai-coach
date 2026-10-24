import type { RealtimeHub } from './realtime';

export type MobileJob =
  | { type: 'generate_questions'; ownerId: string; questionSetId: string; questionCount: number }
  | { type: 'evaluate_practice'; ownerId: string; sessionId: string }
  | { type: 'match_cv'; ownerId: string; assessmentId: string }
  | { type: 'analyze_media'; ownerId: string; captureId: string };

export type Bindings = {
  DB: D1Database;
  FILES: KVNamespace;
  JOBS: Queue<MobileJob>;
  REALTIME: DurableObjectNamespace<RealtimeHub>;
  DEMO_MODE: string;
  ADMIN_BOOTSTRAP_TOKEN?: string;
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
  FCM_SERVICE_ACCOUNT_JSON?: string;
  IMGBB_API_KEY?: string;
};

export type Variables = { userId: string; userEmail: string; displayName: string };
export type AppEnv = { Bindings: Bindings; Variables: Variables };
export type RealtimePushEvent = {
  id: string;
  type: string;
  data: Record<string, unknown>;
  createdAt: string;
};

export type MessageAttachment = {
  type: 'image';
  url: string;
  thumbnailUrl?: string;
};

export const nowIso = (): string => new Date().toISOString();
export const id = (): string => crypto.randomUUID();

export function base64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/u, '');
}

export function fromBase64Url(value: string): Uint8Array {
  const normalized = value.replaceAll('-', '+').replaceAll('_', '/');
  const binary = atob(normalized + '='.repeat((4 - normalized.length % 4) % 4));
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

export function randomToken(bytes = 32): string {
  return base64Url(crypto.getRandomValues(new Uint8Array(bytes)));
}

export async function sha256(value: string): Promise<string> {
  return base64Url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))));
}

export function readJson<T>(value: string | null | undefined, fallback: T): T {
  if (!value) return fallback;
  try { return JSON.parse(value) as T; } catch { return fallback; }
}

export function parseMessageAttachments(value: unknown): MessageAttachment[] | null {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value) || value.length > 4) return null;
  const attachments: MessageAttachment[] = [];
  for (const item of value) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return null;
    const source = item as Record<string, unknown>;
    if (source.type !== 'image' || typeof source.url !== 'string') return null;
    const url = safeImgbbImageUrl(source.url);
    const thumbnailUrl = typeof source.thumbnailUrl === 'string'
      ? safeImgbbImageUrl(source.thumbnailUrl)
      : undefined;
    if (!url || (source.thumbnailUrl !== undefined && !thumbnailUrl)) return null;
    attachments.push({ type: 'image', url, ...(thumbnailUrl ? { thumbnailUrl } : {}) });
  }
  return attachments;
}

function safeImgbbImageUrl(value: string): string | null {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.hostname !== 'i.ibb.co' || url.username || url.password) return null;
    return url.toString();
  } catch {
    return null;
  }
}

export function bool(value: number | boolean | null | undefined): boolean {
  return value === 1 || value === true;
}

export async function addEvent(
  env: Bindings,
  userId: string,
  eventType: string,
  data: Record<string, unknown> = {},
): Promise<void> {
  const createdAt = nowIso();
  await env.DB.prepare('INSERT INTO realtime_events(user_id, event_type, data_json, created_at) VALUES (?, ?, ?, ?)')
    .bind(userId, eventType, JSON.stringify(data), createdAt).run();
  try {
    await env.REALTIME.getByName(userId).publish({
      id: id(), type: eventType, data, createdAt,
    });
  } catch {
    // The event is durable in D1. A later WebSocket reconnect triggers a sync.
  }
}

export async function addOrganizationEvent(
  env: Bindings,
  organizationId: string,
  eventType: string,
  data: Record<string, unknown> = {},
): Promise<void> {
  const members = await env.DB.prepare('SELECT user_id FROM organization_members WHERE organization_id = ?')
    .bind(organizationId).all<{ user_id: string }>();
  if (!members.results.length) return;
  const createdAt = nowIso();
  await env.DB.batch(members.results.map((member) => env.DB.prepare('INSERT INTO realtime_events(user_id, event_type, data_json, created_at) VALUES (?, ?, ?, ?)')
    .bind(member.user_id, eventType, JSON.stringify(data), createdAt)));
  await Promise.all(members.results.map(async (member) => {
    try {
      await env.REALTIME.getByName(member.user_id).publish({
        id: id(), type: eventType, data, createdAt,
      });
    } catch {
      // The event is durable in D1. A later WebSocket reconnect triggers a sync.
    }
  }));
}

export async function addRoleEvent(
  env: Bindings,
  role: 'UNIVERSITY_ADMIN',
  eventType: string,
  data: Record<string, unknown> = {},
): Promise<void> {
  const admins = await env.DB.prepare('SELECT id FROM users WHERE roles_json LIKE ?')
    .bind(`%"${role}"%`).all<{ id: string }>();
  await Promise.all(admins.results.map((admin) => addEvent(env, admin.id, eventType, data)));
}

