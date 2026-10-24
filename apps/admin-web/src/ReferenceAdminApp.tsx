import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Alert, Avatar, Box, Button, Card, CardContent, Chip, CircularProgress, Divider, Drawer, IconButton, InputAdornment, MenuItem, Paper, Select, Stack, Tab, Tabs, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography } from '@mui/material';
import { AssessmentOutlined, Close, DashboardOutlined, DownloadOutlined, FileUploadOutlined, FilterListOutlined, GroupOutlined, LanguageOutlined, LogoutOutlined, ManageAccountsOutlined, MemoryOutlined, MoreHoriz, NotificationsNoneOutlined, PeopleAltOutlined, Search, SettingsOutlined, ShieldOutlined, StarBorderOutlined, VerifiedUserOutlined } from '@mui/icons-material';
import type { AdminLearner, AnalyticsOverview, LeaderboardEntry, Notification, Session, UserProfile, UserSettings } from '@interview/contracts';
import { api, connectRealtime, sessionStore } from './infrastructure/apiClient';
import { useTranslation } from './i18n';
import { AdminAuth } from './ui/AdminAuth';
import { useWorkspaceRealtimeStatus, useWorkspaceVisibleRefresh, WorkspaceKpi, WorkspaceLoading, WorkspaceNotificationBell, WorkspaceRefreshControls, WorkspaceShell, WorkspaceToolbar, workspaceTokens } from '@interview/design-system';

type Page = 'dashboard' | 'learners' | 'leaderboard' | 'organizations' | 'recruiters' | 'moderation' | 'reports' | 'governance' | 'settings';
const { navy, primary, border, ink } = workspaceTokens;
const softBlue = '#EFF6FF';
const Kpi = WorkspaceKpi;
const LoadingPanel = WorkspaceLoading;

import { Dashboard, Governance, Learners, Moderation, OrganizationVerification, Recruiters, Reports, Settings } from './ui/AdminPages';

export default function ReferenceAdminApp() {
  const { t } = useTranslation();

  const [session, setSession] = useState<Session | null>(() => sessionStore.read());
  const [user, setUser] = useState<UserProfile | null>(null);
  const [page, setPage] = useState<Page>('dashboard');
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
      if (type?.startsWith('notification.') || type === 'message.created') void loadNotifications();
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
      onOpenMessage={() => undefined}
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
    window.addEventListener('interview:admin-session-refreshed', refreshed);
    window.addEventListener('interview:admin-session-expired', expired);
    return () => {
      window.removeEventListener('interview:admin-session-refreshed', refreshed);
      window.removeEventListener('interview:admin-session-expired', expired);
    };
  }, []);
  if (!session) return <AdminAuth onLogin={setSession} />;
  const items = [{ id: 'dashboard', label: t('web-ui-001'), icon: <DashboardOutlined /> }, { id: 'learners', label: t('web-ui-002'), icon: <GroupOutlined /> }, { id: 'leaderboard', label: t('web-ui-003'), icon: <StarBorderOutlined /> }, { id: 'organizations', label: t('web-ui-004'), icon: <VerifiedUserOutlined /> }, { id: 'recruiters', label: t('admin-recruiters-title'), icon: <ManageAccountsOutlined /> }, { id: 'moderation', label: t('web-ui-005'), icon: <ShieldOutlined /> }, { id: 'reports', label: t('web-ui-006'), icon: <AssessmentOutlined /> }, { id: 'governance', label: t('web-ui-007'), icon: <MemoryOutlined /> }, { id: 'settings', label: t('web-ui-008'), icon: <SettingsOutlined /> }];
  const titles = { dashboard: t('web-ui-001'), learners: t('web-ui-002'), leaderboard: t('web-ui-003'), organizations: t('web-ui-004'), recruiters: t('admin-recruiters-title'), moderation: t('web-ui-005'), reports: t('web-ui-006'), governance: t('web-ui-007'), settings: t('web-ui-008') };
  function logout() {
    const refreshToken = session?.refreshToken;
    sessionStore.clear();
    setSession(null);
    setUser(null);
    if (refreshToken) void api.logout(refreshToken).catch(() => undefined);
  }
  return <WorkspaceShell items={items} active={page} title={titles[page]} user={user} roleLabel={t('admin-role-label')} logoutLabel={t('workspace-sign-out')} fallbackUserLabel={t('workspace-user')} onNavigate={id => setPage(id as Page)} onLogout={logout} toolbar={toolbar}>{page === 'dashboard' && <Dashboard token={session.accessToken} />}{page === 'learners' && <Learners token={session.accessToken} />}{page === 'leaderboard' && <Learners token={session.accessToken} leaderboard />}{page === 'organizations' && <OrganizationVerification token={session.accessToken} />}{page === 'recruiters' && <Recruiters token={session.accessToken} />}{page === 'moderation' && <Moderation token={session.accessToken} />}{page === 'reports' && <Reports token={session.accessToken} />}{page === 'governance' && <Governance token={session.accessToken} />}{page === 'settings' && <Settings token={session.accessToken} user={user} />}</WorkspaceShell>;
}
