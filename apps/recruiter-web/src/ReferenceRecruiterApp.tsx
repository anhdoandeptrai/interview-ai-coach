import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Alert, Avatar, Box, Button, Card, CardContent, Chip, CircularProgress, Divider, Drawer, IconButton, InputAdornment, LinearProgress, MenuItem, Paper, Select, Stack, Tab, Tabs, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography } from '@mui/material';
import { Add as Plus, AssessmentOutlined, ChatBubbleOutlineOutlined, Close, DashboardOutlined, FilterListOutlined, GroupOutlined, InboxOutlined, LogoutOutlined, MoreHoriz, NotificationsNoneOutlined, PersonSearchOutlined, Search, SettingsOutlined, Send, WorkOutlineOutlined } from '@mui/icons-material';
import type { Conversation, Notification, Opportunity, Organization, RecruiterApplication, Session, UserProfile } from '@interview/contracts';
import { api, connectRealtime, sessionStore } from './infrastructure/apiClient';
import { useTranslation } from './i18n';
import { RecruiterAuth } from './ui/RecruiterAuth';
import { useWorkspaceRealtimeStatus, useWorkspaceVisibleRefresh, WorkspaceKpi, WorkspaceLoading, WorkspaceNotificationBell, WorkspaceRefreshControls, WorkspaceShell, WorkspaceToolbar, workspaceTokens } from '@interview/design-system';

type Page = 'dashboard' | 'opportunities' | 'talent' | 'inbox' | 'settings';
const { navy, primary, border, ink } = workspaceTokens;
const Kpi = WorkspaceKpi;
const LoadingPanel = WorkspaceLoading;

import { Dashboard, Inbox, Opportunities, Settings, Talent } from './ui/RecruiterPages';

export default function ReferenceRecruiterApp() {
  const { t } = useTranslation();

  const [session, setSession] = useState<Session | null>(() => sessionStore.read()); const [user, setUser] = useState<UserProfile | null>(null); const [page, setPage] = useState<Page>('dashboard'); const [inboxConversationId, setInboxConversationId] = useState<string | null>(null);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadNotificationCount, setUnreadNotificationCount] = useState(0);
  const realtimeStatus = useWorkspaceRealtimeStatus(Boolean(session));
  useWorkspaceVisibleRefresh(Boolean(session));
  const loadNotifications = useCallback(async () => {
    if (!session) return;
    try {
      const feed = await api.notifications(session.accessToken);
      setNotifications(feed.items);
      setUnreadNotificationCount(feed.unreadCount);
    } catch { /* Keep the last successful notification state while offline. */ }
  }, [session]);
  useEffect(() => {
    if (!session) return undefined;
    void loadNotifications();
    const refresh = () => void loadNotifications();
    const realtime = (event: Event) => {
      const type = (event as CustomEvent<{ type?: string }>).detail?.type;
      if (type?.startsWith('notification.') || type === 'message.created' || type === 'application.created') void loadNotifications();
    };
    window.addEventListener('interview:workspace-refresh', refresh);
    window.addEventListener('interview:realtime', realtime);
    return () => {
      window.removeEventListener('interview:workspace-refresh', refresh);
      window.removeEventListener('interview:realtime', realtime);
    };
  }, [loadNotifications, session]);
  const toolbar = <WorkspaceToolbar>
    <WorkspaceRefreshControls status={realtimeStatus} labels={{ refresh: t('admin-jobs-refresh'), live: t('realtime-status-live'), connecting: t('realtime-status-connecting'), reconnecting: t('realtime-status-reconnecting') }} compact />
    <WorkspaceNotificationBell
      notifications={notifications}
      unreadCount={unreadNotificationCount}
      labels={{ title: t('common-notifications'), empty: t('notifications-empty'), markAllRead: t('notifications-mark-all-read'), refresh: t('admin-jobs-refresh') }}
      onRefresh={() => void loadNotifications()}
      onMarkRead={(id) => { void api.markNotificationRead(session!.accessToken, id).then(loadNotifications).catch(() => undefined); }}
      onMarkAllRead={() => { void api.markAllNotificationsRead(session!.accessToken).then(loadNotifications).catch(() => undefined); }}
      onOpenMessage={(conversationId) => { setInboxConversationId(conversationId); setPage('inbox'); }}
    />
  </WorkspaceToolbar>;
  useEffect(() => { if (session) api.me(session.accessToken).then(setUser).catch(() => setUser(session.user as UserProfile)); }, [session]);
  useEffect(() => {
    if (!session) return undefined;
    return connectRealtime(session.accessToken, event => {
      window.dispatchEvent(new CustomEvent('interview:realtime', { detail: event }));
    });
  }, [session]);
  useEffect(() => {
    const refreshed = (event: Event) => setSession((event as CustomEvent<Session>).detail);
    const expired = () => { sessionStore.clear(); setSession(null); setUser(null); };
    window.addEventListener('interview:recruiter-session-refreshed', refreshed);
    window.addEventListener('interview:recruiter-session-expired', expired);
    return () => {
      window.removeEventListener('interview:recruiter-session-refreshed', refreshed);
      window.removeEventListener('interview:recruiter-session-expired', expired);
    };
  }, []);
  if (!session) return <RecruiterAuth onLogin={setSession} />;
  const items = [{ id: 'dashboard', label: t('web-ui-001'), icon: <DashboardOutlined /> }, { id: 'opportunities', label: t('web-ui-094'), icon: <WorkOutlineOutlined /> }, { id: 'talent', label: t('web-ui-127'), icon: <PersonSearchOutlined /> }, { id: 'inbox', label: t('web-ui-128'), icon: <InboxOutlined /> }, { id: 'settings', label: t('web-ui-008'), icon: <SettingsOutlined /> }];
  const titles = { dashboard: t('web-ui-001'), opportunities: t('web-ui-094'), talent: t('web-ui-127'), inbox: t('web-ui-128'), settings: t('web-ui-008') };
  function logout() {
    const refreshToken = session?.refreshToken;
    sessionStore.clear();
    setSession(null);
    setUser(null);
    if (refreshToken) void api.logout(refreshToken).catch(() => undefined);
  }
  function navigate(pageId: string) {
    const nextPage = pageId as Page;
    setPage(nextPage);
    if (nextPage !== 'inbox') setInboxConversationId(null);
  }
  return <WorkspaceShell items={items} active={page} title={titles[page]} user={user} roleLabel={t('recruiter-role-label')} logoutLabel={t('workspace-sign-out')} fallbackUserLabel={t('workspace-user')} onNavigate={navigate} onLogout={logout} toolbar={toolbar}>{page === 'dashboard' && <Dashboard token={session.accessToken} userId={session.user.id} onGo={navigate} />}{page === 'opportunities' && <Opportunities token={session.accessToken} onGo={navigate} />}{page === 'talent' && <Talent token={session.accessToken} onOpenConversation={(conversationId) => { setInboxConversationId(conversationId); setPage('inbox'); }} />}{page === 'inbox' && <Inbox token={session.accessToken} userId={session.user.id} initialConversationId={inboxConversationId} />}{page === 'settings' && <Settings token={session.accessToken} user={user} />}</WorkspaceShell>;
}
