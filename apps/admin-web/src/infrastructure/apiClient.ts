import type { AdminLearner, AnalyticsActivityPoint, AnalyticsOverview, AuditLog, CoachingInsight, Document, DocumentKind, DocumentUpload, Health, LeaderboardEntry, Notification, Opportunity, OpportunityStatus, Organization, OrganizationStatus, QuestionSet, RecruiterAccount, Session, TranslationCatalog, UserProfile, UserSettings } from '@interview/contracts';
import { localizedApiError } from '@interview/i18n';

export type AdminOrganization = Organization & { _count: { members: number; opportunities: number } };
export type AdminOpportunity = Opportunity & { applicationCount: number; createdAt: string; updatedAt: string };
export type AdminTranslationCatalog = Omit<TranslationCatalog, 'entries'> & { keyCount: number; isActive: boolean };

const API_URL = import.meta.env.VITE_ADMIN_API_URL?.trim() || (import.meta.env.DEV ? 'http://localhost:8787/api/v1' : 'https://interview-mobile-edge-api.doanda22.workers.dev/api/v1');

export class ApiError extends Error {
  constructor(public readonly status: number, message: string) {
    super(localizedApiError(message, currentLocale(), status));
    this.name = 'ApiError';
  }
}

function currentLocale() {
  return typeof localStorage === 'undefined'
    ? 'vi'
    : localStorage.getItem('interview.locale') ?? 'vi';
}

let refreshInFlight: Promise<Session | null> | null = null;

function notifySessionRefreshed(session: Session) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<Session>('interview:admin-session-refreshed', { detail: session }));
  }
}

function notifySessionExpired() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('interview:admin-session-expired'));
  }
}

async function refreshSession(refreshToken: string): Promise<Session | null> {
  if (!refreshInFlight) {
    refreshInFlight = request<Session>(
      '/auth/refresh',
      { method: 'POST', body: JSON.stringify({ refreshToken }) },
      undefined,
      false,
    )
      .then((session) => {
        if (!sessionStore.read()) return null;
        sessionStore.write(session);
        notifySessionRefreshed(session);
        return session;
      })
      .catch((cause) => {
        if (cause instanceof ApiError && (cause.status === 401 || cause.status === 403)) {
          sessionStore.clear();
          notifySessionExpired();
        }
        return null;
      })
      .finally(() => { refreshInFlight = null; });
  }
  return refreshInFlight;
}

async function recoverAccessToken(accessToken: string): Promise<string | null> {
  const stored = sessionStore.read();
  if (!stored) return null;

  // Another request may already have rotated the token while this request was in flight.
  if (stored.accessToken !== accessToken) return stored.accessToken;

  const refreshed = await refreshSession(stored.refreshToken);
  return refreshed?.accessToken ?? null;
}

async function request<T>(path: string, init: RequestInit = {}, accessToken?: string, retryOnUnauthorized = true): Promise<T> {
  if (!API_URL) throw new Error(localizedApiError('VITE_API_URL is required for production', currentLocale()));
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`);
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, { ...init, ...(init.method && init.method !== 'GET' ? {} : { cache: init.cache ?? 'no-store' }), headers });
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : 'Failed to fetch';
    throw new Error(localizedApiError(message, currentLocale()));
  }

  if (response.status === 401 && accessToken && retryOnUnauthorized) {
    const recoveredToken = await recoverAccessToken(accessToken);
    if (recoveredToken) return request<T>(path, init, recoveredToken, false);
  }

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const body = await response.json() as { message?: string | string[] };
      message = Array.isArray(body.message) ? body.message.join(', ') : body.message ?? message;
    } catch { /* keep the HTTP fallback */ }
    throw new ApiError(response.status, message);
  }
  if (response.status === 204) return undefined as T;
  const text = await response.text();
  if (!text) return undefined as T;
  return JSON.parse(text) as T;
}

async function requestBlob(path: string, accessToken: string, retryOnUnauthorized = true): Promise<Blob> {
  if (!API_URL) throw new Error(localizedApiError('VITE_API_URL is required for production', currentLocale()));
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, { headers: { Authorization: `Bearer ${accessToken}` } });
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : 'Failed to fetch';
    throw new Error(localizedApiError(message, currentLocale()));
  }

  if (response.status === 401 && retryOnUnauthorized) {
    const recoveredToken = await recoverAccessToken(accessToken);
    if (recoveredToken) return requestBlob(path, recoveredToken, false);
  }

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const body = await response.json() as { message?: string | string[] };
      message = Array.isArray(body.message) ? body.message.join(', ') : body.message ?? message;
    } catch { /* keep the HTTP fallback */ }
    throw new ApiError(response.status, message);
  }
  return response.blob();
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);
  return buffer;
}

function encodeBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/gu, '-').replace(/\//gu, '_').replace(/=+$/u, '');
}

function decodeBase64Url(value: string): Uint8Array {
  const normalized = value.replace(/-/gu, '+').replace(/_/gu, '/');
  const binary = atob(normalized + '='.repeat((4 - normalized.length % 4) % 4));
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

async function derivePasswordVerifier(password: string, salt: string, iterations: number): Promise<string> {
  const key = await crypto.subtle.importKey('raw', toArrayBuffer(new TextEncoder().encode(password)), 'PBKDF2', false, ['deriveBits']);
  const verifier = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: toArrayBuffer(decodeBase64Url(salt)), iterations },
    key,
    256,
  );
  return encodeBase64Url(new Uint8Array(verifier));
}

async function loginWithPassword(emailInput: string, password: string): Promise<Session> {
  const email = emailInput.trim().toLowerCase();
  const challenge = await request<{ challengeId: string; nonce: string; salt: string; iterations: number }>('/auth/challenge', {
    method: 'POST', body: JSON.stringify({ email }),
  });
  const verifier = await derivePasswordVerifier(password, challenge.salt, challenge.iterations);
  const key = await crypto.subtle.importKey('raw', toArrayBuffer(decodeBase64Url(verifier)), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const proofBytes = await crypto.subtle.sign('HMAC', key, toArrayBuffer(new TextEncoder().encode(`${challenge.challengeId}.${challenge.nonce}.${email}`)));
  return request<Session>('/auth/login', {
    method: 'POST', body: JSON.stringify({ email, challengeId: challenge.challengeId, proof: encodeBase64Url(new Uint8Array(proofBytes)) }),
  });
}

export const api = {
  health: () => request<Health>('/health'),
  availableLocales: () => request<Array<{ locale: string; name: string }>>('/i18n/locales'),
  login: loginWithPassword,
  logout: (refreshToken: string) => request<{ ok?: boolean; success?: boolean }>('/auth/logout', { method: 'POST', body: JSON.stringify({ refreshToken }) }),
  me: (token: string) => request<UserProfile>('/me', {}, token),
  settings: (token: string) => request<UserSettings>('/me/settings', {}, token),
  updateProfile: (token: string, input: Partial<Pick<UserProfile, 'displayName' | 'phone' | 'bio'>>) => request<UserProfile>('/me', { method: 'PATCH', body: JSON.stringify(input) }, token),
  updateSettings: (token: string, input: Partial<Pick<UserSettings, 'theme' | 'notificationsEnabled' | 'defaultDurationSeconds' | 'publicEmail' | 'publicBio' | 'publicCv' | 'allowRecruiterMessages'>>) => request<UserSettings>('/me/settings', { method: 'PATCH', body: JSON.stringify(input) }, token),
  notifications: (token: string) => request<{ items: Notification[]; unreadCount: number }>('/notifications', {}, token),
  realtimeTicket: (token: string) => request<{ ticket: string }>('/realtime/ticket', { method: 'POST', body: '{}' }, token),
  markNotificationRead: (token: string, id: string) => request<{ ok: boolean }>(`/notifications/${encodeURIComponent(id)}/read`, { method: 'PATCH' }, token),
  markAllNotificationsRead: (token: string) => request<{ count: number }>('/notifications/read-all', { method: 'PATCH' }, token),
  createUploadUrl: (token: string, input: { kind: DocumentKind; filename: string; mime: string; size: number }) => request<DocumentUpload>('/documents/upload-url', { method: 'POST', body: JSON.stringify(input) }, token),
  completeDocument: (token: string, id: string, extractedText?: string) => request<Document>(`/documents/${id}/complete`, { method: 'POST', body: JSON.stringify(extractedText !== undefined ? { extractedText } : {}) }, token),
  document: (token: string, id: string) => request<Document>(`/documents/${id}`, {}, token),
  analytics: (token: string) => request<AnalyticsOverview>('/admin/analytics/overview', {}, token),
  activity: (token: string, days = 30) => request<AnalyticsActivityPoint[]>(`/admin/analytics/activity?days=${days}`, {}, token),
  exportOverview: (token: string, days = 30) => requestBlob(`/admin/analytics/overview/export?days=${days}`, token),
  learners: (token: string, search = '') => request<AdminLearner[]>(`/admin/analytics/learners?limit=100${search ? `&search=${encodeURIComponent(search)}` : ''}`, {}, token),
  exportLearners: async (token: string, search = '') => {
    const query = search ? `?limit=100&search=${encodeURIComponent(search)}` : '?limit=100';
    return requestBlob(`/admin/analytics/learners/export${query}`, token);
  },
  leaderboard: (token: string) => request<LeaderboardEntry[]>('/admin/analytics/leaderboard?limit=20', {}, token),
  organizations: (token: string, status = '') => request<AdminOrganization[]>(`/admin/analytics/organizations?limit=100${status ? `&status=${status}` : ''}`, {}, token),
  updateOrganizationStatus: (token: string, id: string, status: OrganizationStatus) => request<Organization>(`/admin/analytics/organizations/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }, token),
  recruiters: (token: string, status = '', search = '') => request<RecruiterAccount[]>(`/admin/recruiters?${new URLSearchParams({ ...(status ? { status } : {}), ...(search ? { search } : {}) })}`, {}, token),
  activateRecruiter: (token: string, id: string) => request<RecruiterAccount>(`/admin/recruiters/${encodeURIComponent(id)}/activate`, { method: 'POST' }, token),
  audit: (token: string, action = '') => request<AuditLog[]>('/admin/audit?limit=100' + (action ? '&action=' + encodeURIComponent(action) : ''), {}, token),
  opportunities: (token: string, search = '', status = '') => request<AdminOpportunity[]>('/admin/opportunities?limit=100' + (search ? '&search=' + encodeURIComponent(search) : '') + (status ? '&status=' + encodeURIComponent(status) : ''), { cache: 'no-store' }, token),
  updateOpportunityStatus: (token: string, id: string, status: OpportunityStatus) => request<{ id: string; status: OpportunityStatus; updatedAt: string }>('/admin/opportunities/' + encodeURIComponent(id) + '/status', { method: 'PATCH', body: JSON.stringify({ status }) }, token),
  translationCatalogs: (token: string) => request<AdminTranslationCatalog[]>('/admin/i18n/catalogs', {}, token),
  importTranslationCatalog: (token: string, input: { locale: string; name: string; entries: Record<string, string>; sourceFile?: string }) => request<TranslationCatalog>('/admin/i18n/catalogs/import', { method: 'POST', body: JSON.stringify(input) }, token),
  exportAudit: async (token: string, action?: string) => {
    const query = action ? `?limit=200&action=${encodeURIComponent(action)}` : '?limit=200';
    return requestBlob(`/admin/audit/export${query}`, token);
  },
  exportResearchDataset: async (token: string) => {
    return requestBlob('/admin/analytics/ai-dataset/export?limit=5000', token);
  },
  exportMediaLabelQueue: async (token: string) => {
    return requestBlob('/admin/analytics/ai-dataset/media-label-queue?limit=100', token);
  },
  coaching: (token: string, sessionId: string) => request<CoachingInsight>(`/practice/sessions/${sessionId}/coaching`, {}, token),
  generateQuestionSet: (token: string, input: { documentId: string; title: string; questionCount?: number }) => request<QuestionSet>('/question-sets/generate', { method: 'POST', body: JSON.stringify(input) }, token),
  questionSet: (token: string, id: string) => request<QuestionSet>(`/question-sets/${id}`, {}, token),
};

export const sessionStore = {
  read(): Session | null {
    try { return JSON.parse(sessionStorage.getItem('interview.session') ?? 'null') as Session | null; } catch { return null; }
  },
  write(session: Session) {
    sessionStorage.setItem('interview.session', JSON.stringify(session));
    window.dispatchEvent(new Event('interview:session-changed'));
  },
  clear() { sessionStorage.removeItem('interview.session'); window.dispatchEvent(new Event('interview:session-changed')); },
};

export type RealtimeEvent = { id?: string; type: string; data: unknown };

/** Keeps one authenticated push connection open; REST remains the source of truth for screens. */
export function connectRealtime(token: string, onEvent: (event: RealtimeEvent) => void): () => void {
  let currentToken = token;
  let stopped = false;
  let socket: WebSocket | null = null;
  let reconnectTimer: number | undefined;
  let heartbeatTimer: number | undefined;
  let failures = 0;

  const scheduleReconnect = () => {
    if (stopped || reconnectTimer !== undefined) return;
    failures += 1;
    const delay = Math.min(30_000, 1_000 * 2 ** Math.min(failures - 1, 5));
    reconnectTimer = window.setTimeout(() => {
      reconnectTimer = undefined;
      void connect();
    }, delay);
  };

  const connect = async () => {
    if (stopped) return;
    try {
      const { ticket } = await api.realtimeTicket(currentToken);
      currentToken = sessionStore.read()?.accessToken ?? currentToken;
      if (stopped) return;
      const resolved = new URL(`${API_URL.replace(/\/+$/u, '')}/realtime/socket?ticket=${encodeURIComponent(ticket)}`, window.location.origin);
      resolved.protocol = resolved.protocol === 'https:' ? 'wss:' : 'ws:';
      const connection = new WebSocket(resolved.toString());
      socket = connection;
      connection.onopen = () => {
        if (stopped) { connection.close(1000, 'Client stopped'); return; }
        failures = 0;
        onEvent({ type: 'realtime.connected', data: {} });
        heartbeatTimer = window.setInterval(() => {
          if (connection.readyState === WebSocket.OPEN) connection.send('ping');
        }, 25_000);
      };
      connection.onmessage = message => {
        if (message.data === 'pong' || typeof message.data !== 'string') return;
        try {
          const payload = JSON.parse(message.data) as { id?: string; type?: string; data?: unknown };
          if (typeof payload.type === 'string') {
            onEvent({ id: payload.id, type: payload.type, data: payload.data ?? {} });
          }
        } catch { /* Ignore malformed messages and keep the socket alive. */ }
      };
      connection.onclose = () => {
        if (socket === connection) socket = null;
        if (heartbeatTimer !== undefined) window.clearInterval(heartbeatTimer);
        heartbeatTimer = undefined;
        if (stopped) return;
        onEvent({ type: 'realtime.disconnected', data: {} });
        scheduleReconnect();
      };
      connection.onerror = () => { /* onclose owns reconnection */ };
    } catch {
      currentToken = sessionStore.read()?.accessToken ?? currentToken;
      if (!stopped) {
        onEvent({ type: 'realtime.disconnected', data: {} });
        scheduleReconnect();
      }
    }
  };

  void connect();
  return () => {
    stopped = true;
    if (reconnectTimer !== undefined) window.clearTimeout(reconnectTimer);
    if (heartbeatTimer !== undefined) window.clearInterval(heartbeatTimer);
    socket?.close(1000, 'Client stopped');
  };
}

export async function uploadPdf(file: File, upload: DocumentUpload) {
  let response: Response;
  try {
    response = await fetch(upload.uploadUrl, { method: 'PUT', headers: { 'Content-Type': file.type }, body: file });
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : 'Failed to fetch';
    throw new Error(localizedApiError(message, currentLocale()));
  }
  if (!response.ok) throw new ApiError(response.status, 'The PDF could not be uploaded to storage');
}

export { API_URL };
