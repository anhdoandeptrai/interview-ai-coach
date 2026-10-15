import { useEffect, useState, type ReactNode } from 'react';
import { Alert, Avatar, Box, Button, Card, CardContent, Chip, CircularProgress, Divider, Drawer, IconButton, InputAdornment, MenuItem, Paper, Select, Stack, Tab, Tabs, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography } from '@mui/material';
import { AssessmentOutlined, Close, DashboardOutlined, DownloadOutlined, FileUploadOutlined, FilterListOutlined, GroupOutlined, LanguageOutlined, LogoutOutlined, MemoryOutlined, MoreHoriz, NotificationsNoneOutlined, PeopleAltOutlined, Search, SettingsOutlined, ShieldOutlined, StarBorderOutlined, VerifiedUserOutlined } from '@mui/icons-material';
import type { AdminLearner, AnalyticsOverview, LeaderboardEntry, Session, UserProfile, UserSettings } from '@interview/contracts';
import { api, connectRealtime, sessionStore } from './infrastructure/apiClient';
import { useTranslation } from './i18n';
import { AdminAuth } from './ui/AdminAuth';
import { WorkspaceKpi, WorkspaceLoading, WorkspaceShell, workspaceTokens } from '@interview/design-system';

type Page = 'dashboard' | 'learners' | 'leaderboard' | 'organizations' | 'governance' | 'settings';
const { navy, primary, border, ink } = workspaceTokens;
const softBlue = '#EFF6FF';
const Kpi = WorkspaceKpi;
const LoadingPanel = WorkspaceLoading;

import { Dashboard, Governance, Learners, OrganizationVerification, Settings } from './ui/AdminPages';

export default function ReferenceAdminApp() {
  const [session, setSession] = useState<Session | null>(() => sessionStore.read());
  const [user, setUser] = useState<UserProfile | null>(null);
  const [page, setPage] = useState<Page>('dashboard');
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
  const items = [{ id: 'dashboard', label: 'Tổng quan', icon: <DashboardOutlined /> }, { id: 'learners', label: 'Người học', icon: <GroupOutlined /> }, { id: 'leaderboard', label: 'Bảng xếp hạng', icon: <StarBorderOutlined /> }, { id: 'organizations', label: 'Xác minh tổ chức', icon: <VerifiedUserOutlined /> }, { id: 'governance', label: 'AI & Dataset', icon: <MemoryOutlined /> }, { id: 'settings', label: 'Cài đặt', icon: <SettingsOutlined /> }];
  const titles = { dashboard: 'Tổng quan', learners: 'Người học', leaderboard: 'Bảng xếp hạng', organizations: 'Xác minh tổ chức', governance: 'AI & Dataset', settings: 'Cài đặt' };
  function logout() { sessionStore.clear(); setSession(null); setUser(null); }
  return <WorkspaceShell items={items} active={page} title={titles[page]} user={user} roleLabel="University Admin" onNavigate={id => setPage(id as Page)} onLogout={logout}>{page === 'dashboard' && <Dashboard token={session.accessToken} />}{page === 'learners' && <Learners token={session.accessToken} />}{page === 'leaderboard' && <Learners token={session.accessToken} leaderboard />}{page === 'organizations' && <OrganizationVerification token={session.accessToken} />}{page === 'governance' && <Governance token={session.accessToken} />}{page === 'settings' && <Settings token={session.accessToken} user={user} />}</WorkspaceShell>;
}
