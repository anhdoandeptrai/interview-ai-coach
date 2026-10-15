export type MobileJob =
  | { type: 'generate_questions'; ownerId: string; questionSetId: string; questionCount: number }
  | { type: 'evaluate_practice'; ownerId: string; sessionId: string }
  | { type: 'match_cv'; ownerId: string; assessmentId: string }
  | { type: 'analyze_media'; ownerId: string; captureId: string };

export type Bindings = {
  DB: D1Database;
  FILES: KVNamespace;
  JOBS: Queue<MobileJob>;
  DEMO_MODE: string;
  WEB_API_ORIGIN: string;
};

export type Variables = { userId: string; userEmail: string; displayName: string };
export type AppEnv = { Bindings: Bindings; Variables: Variables };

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

export function bool(value: number | boolean | null | undefined): boolean {
  return value === 1 || value === true;
}

export async function addEvent(
  db: D1Database,
  userId: string,
  eventType: string,
  data: Record<string, unknown> = {},
): Promise<void> {
  await db.prepare('INSERT INTO realtime_events(user_id, event_type, data_json, created_at) VALUES (?, ?, ?, ?)')
    .bind(userId, eventType, JSON.stringify(data), nowIso()).run();
}

