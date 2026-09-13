import type { Conversation, Message, Notification, Opportunity, Organization, PublicLearnerProfile, PublicLeaderboardEntry, RecruiterApplication, Session, UpdateOpportunityInput, UserProfile } from '@interview/contracts';

const API_URL = import.meta.env.VITE_API_URL?.trim() || (import.meta.env.DEV ? 'http://localhost:3000/api/v1' : 'https://interview-ai-coach-api.onrender.com/api/v1');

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
  organizations: (token: string) => request<Organization[]>('/recruiter/organizations', {}, token),
  createOrganization: (token: string, input: { name: string; description?: string }) => request<Organization>('/recruiter/organizations', { method: 'POST', body: JSON.stringify(input) }, token),
  opportunities: (token: string) => request<Opportunity[]>('/recruiter/opportunities', {}, token),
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

export { ApiError, API_URL };
