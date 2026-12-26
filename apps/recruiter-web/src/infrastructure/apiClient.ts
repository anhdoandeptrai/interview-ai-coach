import type { Conversation, Message, MessageAttachment, Notification, Opportunity, Organization, PublicLearnerProfile, PublicLeaderboardEntry, RecruiterApplication, Session, UpdateOpportunityInput, UserProfile, UserSettings } from '@interview/contracts';
import { localizedApiError } from '@interview/i18n';

const API_URL = import.meta.env.VITE_RECRUITER_API_URL?.trim() || (import.meta.env.DEV ? 'http://localhost:8787/api/v1' : 'https://interview-mobile-edge-api.doanda22.workers.dev/api/v1');

class ApiError extends Error {
  constructor(public readonly status: number, message: string) { super(localizedApiError(message, currentLocale(), status)); }
}

function currentLocale() {
  return typeof localStorage === 'undefined'
    ? 'vi'
    : localStorage.getItem('interview.locale') ?? 'vi';
}

let refreshInFlight: Promise<Session | null> | null = null;

function notifySessionRefreshed(session: Session) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<Session>('interview:recruiter-session-refreshed', { detail: session }));
  }
}

function notifySessionExpired() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('interview:recruiter-session-expired'));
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
  if (stored.accessToken !== accessToken) return stored.accessToken;
  const refreshed = await refreshSession(stored.refreshToken);
  return refreshed?.accessToken ?? null;
}

async function request<T>(path: string, init: RequestInit = {}, token?: string, retryOnUnauthorized = true): Promise<T> {
  if (!API_URL) throw new Error(localizedApiError('VITE_API_URL is required for production', currentLocale()));
  const headers = new Headers(init.headers);
  const isMultipartBody = typeof FormData !== 'undefined' && init.body instanceof FormData;
  if (init.body && !isMultipartBody && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  if (token) headers.set('Authorization', `Bearer ${token}`);
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, { ...init, ...(init.method && init.method !== 'GET' ? {} : { cache: init.cache ?? 'no-store' }), headers });
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : 'Failed to fetch';
    throw new Error(localizedApiError(message, currentLocale()));
  }
  if (response.status === 401 && token && retryOnUnauthorized) {
    const recoveredToken = await recoverAccessToken(token);
    if (recoveredToken) return request<T>(path, init, recoveredToken, false);
  }
  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try { const body = await response.json() as { message?: string | string[] }; message = Array.isArray(body.message) ? body.message.join(', ') : body.message ?? message; } catch { /* keep fallback */ }
    throw new ApiError(response.status, message);
  }
  if (response.status === 204) return undefined as T;
  const text = await response.text();
  if (!text) return undefined as T;
  return JSON.parse(text) as T;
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
  availableLocales: () => request<Array<{ locale: string; name: string }>>('/i18n/locales'),
  register: async (input: { email: string; password: string; displayName: string }) => {
    const email = input.email.trim().toLowerCase();
    const saltBytes = crypto.getRandomValues(new Uint8Array(16));
    const salt = encodeBase64Url(saltBytes);
    const verifier = await derivePasswordVerifier(input.password, salt, 600_000);
    await request('/auth/register', { method: 'POST', body: JSON.stringify({ email, displayName: input.displayName, salt, verifier, role: 'RECRUITER' }) });
  },
  login: loginWithPassword,
  me: (token: string) => request<UserProfile>('/me', {}, token),
  settings: (token: string) => request<UserSettings>('/me/settings', {}, token),
  updateProfile: (token: string, input: Partial<Pick<UserProfile, 'displayName' | 'phone' | 'bio'>>) => request<UserProfile>('/me', { method: 'PATCH', body: JSON.stringify(input) }, token),
  updateSettings: (token: string, input: Partial<Pick<UserSettings, 'theme' | 'notificationsEnabled' | 'defaultDurationSeconds' | 'publicEmail' | 'publicBio' | 'publicCv' | 'allowRecruiterMessages'>>) => request<UserSettings>('/me/settings', { method: 'PATCH', body: JSON.stringify(input) }, token),
  organizations: (token: string) => request<Organization[]>('/recruiter/organizations', {}, token),
  updateOrganization: (token: string, id: string, input: { name?: string; description?: string }) => request<Organization>(`/recruiter/organizations/${id}`, { method: 'PATCH', body: JSON.stringify(input) }, token),
  createOrganization: (token: string, input: { name: string; description?: string }) => request<Organization>('/recruiter/organizations', { method: 'POST', body: JSON.stringify(input) }, token),
  opportunities: (token: string, search = '', status = '') => request<Opportunity[]>(`/recruiter/opportunities?${new URLSearchParams({ ...(search ? { search } : {}), ...(status ? { status } : {}) })}`, {}, token),
  publicLeaderboard: (token: string, search = '') => request<PublicLeaderboardEntry[]>(`/leaderboard?limit=50${search.trim() ? `&search=${encodeURIComponent(search.trim())}` : ''}`, {}, token),
  publicLearnerProfile: (token: string, id: string) => request<PublicLearnerProfile>(`/leaderboard/${id}`, {}, token),
  createOpportunity: async (token: string, input: { organizationId: string; title: string; description: string; location?: string; workplace?: string; requiredSkills?: string[]; preferredSkills?: string[]; requiredWeight?: number; preferredWeight?: number; contextWeight?: number; matchThreshold?: number }) => {
    const opportunity = await request<Opportunity>('/recruiter/opportunities', { method: 'POST', body: JSON.stringify(input) }, token);
    window.dispatchEvent(new CustomEvent<Opportunity>('interview:opportunity-created', { detail: opportunity }));
    return opportunity;
  },
  publish: (token: string, id: string) => request<Opportunity>(`/recruiter/opportunities/${id}/publish`, { method: 'PATCH' }, token),
  updateOpportunity: (token: string, id: string, input: UpdateOpportunityInput) => request<Opportunity>(`/recruiter/opportunities/${id}`, { method: 'PATCH', body: JSON.stringify(input) }, token),
  closeOpportunity: (token: string, id: string) => request<Opportunity>(`/recruiter/opportunities/${id}/close`, { method: 'PATCH' }, token),
  applications: (token: string, id: string) => request<RecruiterApplication[]>(`/recruiter/opportunities/${id}/applications`, {}, token),
  updateApplicationStatus: (token: string, id: string, status: RecruiterApplication['status']) => request<RecruiterApplication>(`/recruiter/applications/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }, token),
  inviteToInterview: (token: string, id: string) => request<RecruiterApplication>(`/recruiter/applications/${id}/invite`, { method: 'POST' }, token),
  createConversation: (token: string, applicationId: string) => request<{ id: string; conversationId: string; learnerId: string; userId: string }>('/recruiter/conversations', { method: 'POST', body: JSON.stringify({ applicationId }) }, token),
  createDirectConversation: (token: string, participantId: string) => request<{ id: string; conversationId: string; learnerId: string; userId: string }>('/recruiter/conversations', { method: 'POST', body: JSON.stringify({ participantId }) }, token),
  conversations: (token: string) => request<Conversation[]>('/recruiter/conversations', {}, token),
  messages: (token: string, conversationId: string, since?: string) => request<Message[]>(`/recruiter/conversations/${conversationId}/messages${since ? `?since=${encodeURIComponent(since)}` : ''}`, {}, token),
  sendMessage: (token: string, conversationId: string, body: string, attachments: MessageAttachment[] = []) => request<Message>(`/recruiter/conversations/${conversationId}/messages`, { method: 'POST', body: JSON.stringify({ body, attachments }) }, token),
  uploadConversationImage: (token: string, conversationId: string, image: File) => {
    const form = new FormData();
    form.append('image', image, image.name);
    return request<MessageAttachment>(`/recruiter/conversations/${conversationId}/images`, { method: 'POST', body: form }, token);
  },
  markConversationRead: (token: string, conversationId: string) => request<{ conversationId: string; userId: string; lastReadAt: string }>(`/recruiter/conversations/${conversationId}/read`, { method: 'PATCH' }, token),
  notifications: (token: string) => request<{ items: Notification[]; unreadCount: number }>('/notifications', {}, token),
  realtimeTicket: (token: string) => request<{ ticket: string }>('/realtime/ticket', { method: 'POST', body: '{}' }, token),
  markNotificationRead: (token: string, id: string) => request<{ ok: boolean }>(`/notifications/${encodeURIComponent(id)}/read`, { method: 'PATCH' }, token),
  markAllNotificationsRead: (token: string) => request<{ count: number }>('/notifications/read-all', { method: 'PATCH' }, token),
  logout: (refreshToken: string) => request<{ ok?: boolean; success?: boolean }>('/auth/logout', { method: 'POST', body: JSON.stringify({ refreshToken }) }),
};

export const sessionStore = {
  read: () => { try { return JSON.parse(sessionStorage.getItem('interview.recruiter.session') ?? 'null') as Session | null; } catch { return null; } },
  write: (session: Session) => { sessionStorage.setItem('interview.recruiter.session', JSON.stringify(session)); window.dispatchEvent(new Event('interview:session-changed')); },
  clear: () => { sessionStorage.removeItem('interview.recruiter.session'); window.dispatchEvent(new Event('interview:session-changed')); },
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

export { ApiError, API_URL };
