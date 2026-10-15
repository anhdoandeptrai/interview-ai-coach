import { useEffect, useState, type ReactNode } from 'react';
import { Alert, Avatar, Box, Button, Card, CardContent, Chip, CircularProgress, Divider, Drawer, IconButton, InputAdornment, LinearProgress, MenuItem, Paper, Select, Stack, Tab, Tabs, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography } from '@mui/material';
import { Add as Plus, AssessmentOutlined, ChatBubbleOutlineOutlined, Close, DashboardOutlined, FilterListOutlined, GroupOutlined, InboxOutlined, LogoutOutlined, MoreHoriz, NotificationsNoneOutlined, PersonSearchOutlined, Search, SettingsOutlined, Send, WorkOutlineOutlined } from '@mui/icons-material';
import type { Conversation, Opportunity, Organization, RecruiterApplication, Session, UserProfile } from '@interview/contracts';
import { api, connectRealtime, sessionStore } from './infrastructure/apiClient';
import { useTranslation } from './i18n';
import { RecruiterAuth } from './ui/RecruiterAuth';
import { WorkspaceKpi, WorkspaceLoading, WorkspaceShell, workspaceTokens } from '@interview/design-system';

type Page = 'dashboard' | 'opportunities' | 'talent' | 'inbox' | 'settings';
const { navy, primary, border, ink } = workspaceTokens;
const Kpi = WorkspaceKpi;
const LoadingPanel = WorkspaceLoading;

import { Dashboard, Inbox, Opportunities, Settings, Talent } from './ui/RecruiterPages';

export default function ReferenceRecruiterApp() {
  const [session, setSession] = useState<Session | null>(() => sessionStore.read()); const [user, setUser] = useState<UserProfile | null>(null); const [page, setPage] = useState<Page>('dashboard');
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
  const items = [{ id: 'dashboard', label: 'Tổng quan', icon: <DashboardOutlined /> }, { id: 'opportunities', label: 'Bài tuyển dụng', icon: <WorkOutlineOutlined /> }, { id: 'talent', label: 'Tìm nhân tài', icon: <PersonSearchOutlined /> }, { id: 'inbox', label: 'Hộp thư', icon: <InboxOutlined /> }, { id: 'settings', label: 'Cài đặt', icon: <SettingsOutlined /> }];
  const titles = { dashboard: 'Tổng quan', opportunities: 'Bài tuyển dụng', talent: 'Tìm nhân tài', inbox: 'Hộp thư', settings: 'Cài đặt' };
  function logout() { sessionStore.clear(); setSession(null); setUser(null); }
  return <WorkspaceShell items={items} active={page} title={titles[page]} user={user} roleLabel="Recruiter Workspace" onNavigate={id => setPage(id as Page)} onLogout={logout}>{page === 'dashboard' && <Dashboard token={session.accessToken} onGo={setPage} />}{page === 'opportunities' && <Opportunities token={session.accessToken} />}{page === 'talent' && <Talent token={session.accessToken} />}{page === 'inbox' && <Inbox token={session.accessToken} userId={session.user.id} />}{page === 'settings' && <Settings token={session.accessToken} user={user} />}</WorkspaceShell>;
}
