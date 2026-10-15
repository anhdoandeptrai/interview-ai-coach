import type { Conversation, Message, Notification, Opportunity, Organization, PublicLearnerProfile, PublicLeaderboardEntry, RecruiterApplication, Session, UpdateOpportunityInput, UserProfile, UserSettings } from '@interview/contracts';

const API_URL = import.meta.env.VITE_RECRUITER_API_URL?.trim() || (import.meta.env.DEV ? 'http://localhost:3000/api/v1' : 'https://interview-mobile-edge-api.doanda22.workers.dev/web/recruiter/v1');

class ApiError extends Error {
  constructor(public readonly status: number, message: string) { super(message); }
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
  if (stored.accessToken !== accessToken) return stored.accessToken;
  const refreshed = await refreshSession(stored.refreshToken);
  return refreshed?.accessToken ?? null;
}

async function request<T>(path: string, init: RequestInit = {}, token?: string, retryOnUnauthorized = true): Promise<T> {
  if (!API_URL) throw new Error('VITE_API_URL is required for production');
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  if (token) headers.set('Authorization', `Bearer ${token}`);
  const response = await fetch(`${API_URL}${path}`, { ...init, headers });
  if (response.status === 401 && token && retryOnUnauthorized) {
    const recoveredToken = await recoverAccessToken(token);
    if (recoveredToken) return request<T>(path, init, recoveredToken, false);
  }
  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try { const body = await response.json() as { message?: string | string[] }; message = Array.isArray(body.message) ? body.message.join(', ') : body.message ?? message; } catch { /* keep fallback */ }
    throw new ApiError(response.status, message);
  }
  return response.json() as Promise<T>;
}

export const api = {
  register: (input: { email: string; password: string; displayName: string }) => request<Session>('/auth/register', { method: 'POST', body: JSON.stringify({ ...input, role: 'RECRUITER' }) }),
  login: (email: string, password: string) => request<Session>('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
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
  createConversation: (token: string, applicationId: string) => request<Conversation>('/conversations', { method: 'POST', body: JSON.stringify({ applicationId }) }, token),
  createDirectConversation: (token: string, participantId: string) => request<Conversation>('/conversations', { method: 'POST', body: JSON.stringify({ participantId }) }, token),
  conversations: (token: string) => request<Conversation[]>('/conversations', {}, token),
  messages: (token: string, conversationId: string, since?: string) => request<Message[]>(`/conversations/${conversationId}/messages${since ? `?since=${encodeURIComponent(since)}` : ''}`, {}, token),
  sendMessage: (token: string, conversationId: string, body: string) => request<Message>(`/conversations/${conversationId}/messages`, { method: 'POST', body: JSON.stringify({ body }) }, token),
  markConversationRead: (token: string, conversationId: string) => request<{ conversationId: string; userId: string; lastReadAt: string }>(`/conversations/${conversationId}/read`, { method: 'PATCH' }, token),
  notifications: (token: string) => request<{ items: Notification[]; unreadCount: number }>('/notifications', {}, token),
  markAllNotificationsRead: (token: string) => request<{ count: number }>('/notifications/read-all', { method: 'PATCH' }, token),
  logout: (refreshToken: string) => request<{ success: boolean }>('/auth/logout', { method: 'POST', body: JSON.stringify({ refreshToken }) }),
};

export const sessionStore = {
  read: () => { try { return JSON.parse(sessionStorage.getItem('interview.recruiter.session') ?? 'null') as Session | null; } catch { return null; } },
  write: (session: Session) => sessionStorage.setItem('interview.recruiter.session', JSON.stringify(session)),
  clear: () => sessionStorage.removeItem('interview.recruiter.session'),
};

export type RealtimeEvent = { id?: string; type: string; data: unknown };

/**
 * Keeps a browser session subscribed to the API event stream. REST remains the
 * source of truth; a reconnect only wakes the relevant screen to refetch data.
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

export { ApiError, API_URL };
