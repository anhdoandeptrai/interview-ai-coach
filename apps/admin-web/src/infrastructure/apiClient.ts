import type { AdminLearner, AnalyticsActivityPoint, AnalyticsOverview, AuditLog, CoachingInsight, Document, DocumentKind, DocumentUpload, Health, LeaderboardEntry, Organization, OrganizationStatus, QuestionSet, Session, TranslationCatalog, UserProfile, UserSettings } from '@interview/contracts';

export type AdminOrganization = Organization & { _count: { members: number; opportunities: number } };
export type AdminTranslationCatalog = TranslationCatalog & { keyCount: number; isActive: boolean };

const API_URL = import.meta.env.VITE_ADMIN_API_URL?.trim() || (import.meta.env.DEV ? 'http://localhost:3000/api/v1' : 'https://interview-mobile-edge-api.doanda22.workers.dev/web/admin/v1');

export class ApiError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
    this.name = 'ApiError';
  }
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
        sessionStore.write(session);
        notifySessionRefreshed(session);
        return session;
      })
      .catch(() => {
        sessionStore.clear();
        notifySessionExpired();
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
  if (!API_URL) throw new Error('VITE_API_URL is required for production');
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`);
  const response = await fetch(`${API_URL}${path}`, { ...init, headers });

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
  return response.json() as Promise<T>;
}

async function requestBlob(path: string, accessToken: string, retryOnUnauthorized = true): Promise<Blob> {
  if (!API_URL) throw new Error('VITE_API_URL is required for production');
  const response = await fetch(`${API_URL}${path}`, { headers: { Authorization: `Bearer ${accessToken}` } });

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

export const api = {
  health: () => request<Health>('/health'),
  login: (email: string, password: string) => request<Session>('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  logout: (refreshToken: string) => request<{ success: boolean }>('/auth/logout', { method: 'POST', body: JSON.stringify({ refreshToken }) }),
  me: (token: string) => request<UserProfile>('/me', {}, token),
  settings: (token: string) => request<UserSettings>('/me/settings', {}, token),
  updateProfile: (token: string, input: Partial<Pick<UserProfile, 'displayName' | 'phone' | 'bio'>>) => request<UserProfile>('/me', { method: 'PATCH', body: JSON.stringify(input) }, token),
  updateSettings: (token: string, input: Partial<Pick<UserSettings, 'theme' | 'notificationsEnabled' | 'defaultDurationSeconds' | 'publicEmail' | 'publicBio' | 'publicCv' | 'allowRecruiterMessages'>>) => request<UserSettings>('/me/settings', { method: 'PATCH', body: JSON.stringify(input) }, token),
  createUploadUrl: (token: string, input: { kind: DocumentKind; filename: string; mime: string; size: number }) => request<DocumentUpload>('/documents/upload-url', { method: 'POST', body: JSON.stringify(input) }, token),
  completeDocument: (token: string, id: string) => request<Document>(`/documents/${id}/complete`, { method: 'POST', body: JSON.stringify({}) }, token),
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
  audit: (token: string) => request<AuditLog[]>('/admin/audit?limit=100', {}, token),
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
  },
  clear() { sessionStorage.removeItem('interview.session'); },
};

export type RealtimeEvent = { id?: string; type: string; data: unknown };

/**
 * Subscribes to the API event stream and automatically reconnects. Screens
 * still refetch through REST so missed events never make the UI inconsistent.
 */
export function connectRealtime(token: string, onEvent: (event: RealtimeEvent) => void): () => void {
  let currentToken = token;
  let stopped = false;
  let controller: AbortController | null = null;
  let retryTimer: number | undefined;

  const scheduleReconnect = () => {
    if (stopped || retryTimer !== undefined) return;
    retryTimer = window.setTimeout(() => {
      retryTimer = undefined;
      void connect();
    }, 3_000);
  };

  const connect = async () => {
    if (stopped) return;
    const requestController = new AbortController();
    controller = requestController;
    let handedOff = false;
    try {
      const response = await fetch(`${API_URL}/realtime/stream`, {
        headers: { Accept: 'text/event-stream', Authorization: `Bearer ${currentToken}` },
        signal: requestController.signal,
      });
      if (response.status === 401) {
        const recoveredToken = await recoverAccessToken(currentToken);
        if (recoveredToken && !stopped) {
          currentToken = recoveredToken;
          handedOff = true;
          void connect();
          return;
        }
      }
      if (!response.ok || !response.body) throw new Error(`Realtime stream failed (${response.status})`);

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      while (!stopped) {
        const chunk = await reader.read();
        if (chunk.done) break;
        buffer += decoder.decode(chunk.value, { stream: true });
        const blocks = buffer.split(/\r?\n\r?\n/);
        buffer = blocks.pop() ?? '';
        for (const block of blocks) {
          const id = block.match(/^id:\s*(.*)$/m)?.[1];
          const eventName = block.match(/^event:\s*(.*)$/m)?.[1];
          const dataLines = [...block.matchAll(/^data:\s?(.*)$/gm)].map(match => match[1]);
          if (!dataLines.length) continue;
          const parsed = JSON.parse(dataLines.join('\n')) as { type?: string; data?: unknown };
          onEvent({ id, type: eventName ?? parsed.type ?? 'realtime.event', data: parsed.data ?? parsed });
        }
      }
    } catch (error) {
      if (!stopped && !(error instanceof DOMException && error.name === 'AbortError')) scheduleReconnect();
    } finally {
      if (controller === requestController) controller = null;
      if (!stopped && !handedOff) scheduleReconnect();
    }
  };

  void connect();
  return () => {
    stopped = true;
    if (retryTimer !== undefined) window.clearTimeout(retryTimer);
    controller?.abort();
  };
}

export async function uploadPdf(file: File, upload: DocumentUpload) {
  const response = await fetch(upload.uploadUrl, { method: 'PUT', headers: { 'Content-Type': file.type }, body: file });
  if (!response.ok) throw new ApiError(response.status, 'The PDF could not be uploaded to storage');
}

export { API_URL };
