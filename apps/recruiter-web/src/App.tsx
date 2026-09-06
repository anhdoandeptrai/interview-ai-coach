import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert, AppBar, Avatar, Badge, Box, Button, Card, CardContent, Chip, CircularProgress, Container, Dialog, DialogActions,
  DialogContent, DialogTitle, Divider, IconButton, LinearProgress, List, ListItem, ListItemButton, ListItemText, Menu, MenuItem, Paper, Popover, Stack, TextField,
  Toolbar, Tooltip, Typography, Select,
} from '@mui/material';
import AddBusinessRoundedIcon from '@mui/icons-material/AddBusinessRounded';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded';
import LogoutRoundedIcon from '@mui/icons-material/LogoutRounded';
import PeopleAltRoundedIcon from '@mui/icons-material/PeopleAltRounded';
import PublishRoundedIcon from '@mui/icons-material/PublishRounded';
import NotificationsNoneRoundedIcon from '@mui/icons-material/NotificationsNoneRounded';
import MailOutlineRoundedIcon from '@mui/icons-material/MailOutlineRounded';
import DashboardRoundedIcon from '@mui/icons-material/DashboardRounded';
import WorkOutlineRoundedIcon from '@mui/icons-material/WorkOutlineRounded';
import InboxRoundedIcon from '@mui/icons-material/InboxRounded';
import type { Conversation, Message, Notification, Opportunity, Organization, PublicLearnerProfile, PublicLeaderboardEntry, RecruiterApplication, Session, UserProfile } from '@interview/contracts';
import { LoadingState, PageHeader, StatCard, StatusChip, WebAuthShell, WebSidebar } from '@interview/design-system';
import { api, sessionStore } from './infrastructure/apiClient';
import { useTranslation } from './i18n';

type DialogKind = 'organization' | 'opportunity' | null;
type RecruiterView = 'dashboard' | 'opportunities' | 'talent' | 'inbox';
type InboxTarget = { kind: 'application'; applicationId: string } | { kind: 'direct'; participantId: string };

function RecruiterNav({ view, onView, onInbox }: { view: RecruiterView; onView: (view: RecruiterView) => void; onInbox: () => void }) {
  const { t } = useTranslation();
  return <WebSidebar items={[
    { id: 'dashboard', label: t('nav-dashboard'), active: view === 'dashboard', onClick: () => onView('dashboard'), icon: <DashboardRoundedIcon color={view === 'dashboard' ? 'primary' : undefined} /> },
    { id: 'opportunities', label: t('nav-opportunities'), active: view === 'opportunities', onClick: () => onView('opportunities'), icon: <WorkOutlineRoundedIcon color={view === 'opportunities' ? 'primary' : undefined} /> },
    { id: 'talent', label: t('nav-talent'), active: view === 'talent', onClick: () => onView('talent'), icon: <PeopleAltRoundedIcon color={view === 'talent' ? 'primary' : undefined} /> },
    { id: 'inbox', label: t('nav-inbox'), active: view === 'inbox', onClick: onInbox, icon: <InboxRoundedIcon color={view === 'inbox' ? 'primary' : undefined} /> },
  ]} brandSrc="/brand/logo-icon.png" brandLabel={t('common-app-name')} />;
}

function LoginPage({ onLogin }: { onLogin: (session: Session) => void }) {
  const { t } = useTranslation();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('devtuyendung@gmail.com'); const [password, setPassword] = useState('123456'); const [displayName, setDisplayName] = useState('');
  const [loading, setLoading] = useState(false); const [error, setError] = useState('');
  async function submit(event: FormEvent) {
    event.preventDefault(); setLoading(true); setError('');
    try { const session = mode === 'login' ? await api.login(email, password) : await api.register({ email, password, displayName }); if (!session.user.roles.includes('RECRUITER')) throw new Error(t('errors-recruiter-role-required')); sessionStore.write(session); onLogin(session); }
    catch (cause) { setError(cause instanceof Error ? cause.message : t('errors-api-connection')); }
    finally { setLoading(false); }
  }
  return <WebAuthShell title={t('auth-recruiter-title')} description={t('auth-recruiter-description')}>
    <Box component="form" onSubmit={submit} sx={{ width: '100%' }}>
      <Stack alignItems="center" spacing={1} sx={{ mb: 4, textAlign: 'center' }}>
        <Box component="img" src="/brand/logo-horizontal.png" alt={t('common-app-name')} sx={{ width: 240, maxWidth: '100%', height: 92, objectFit: 'contain' }} />
        <Typography variant="h4">{t('auth-recruiter-title')}</Typography>
        <Typography color="text.secondary">{t('auth-recruiter-description')}</Typography>
      </Stack>
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      <Stack spacing={2}>
        {mode === 'register' && <TextField label={t('auth-your-name')} value={displayName} onChange={(event) => setDisplayName(event.target.value)} required />}
        <TextField label={t('auth-work-email')} type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" required />
        <TextField label={t('auth-password')} type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required />
        <Button type="submit" variant="contained" size="large" disabled={loading} startIcon={loading ? <CircularProgress size={18} color="inherit" /> : undefined}>{loading ? t('common-working') : mode === 'login' ? t('auth-sign-in-recruiter') : t('auth-create-recruiter-account')}</Button>
        <Button variant="text" onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>{mode === 'login' ? t('auth-create-recruiter-account') : t('auth-have-account')}</Button>
      </Stack>
    </Box>
  </WebAuthShell>;
}

function OrganizationDialog({ open, onClose, onCreated, token }: { open: boolean; onClose: () => void; onCreated: (organization: Organization) => void; token: string }) {
  const { t } = useTranslation();
  const [name, setName] = useState(''); const [description, setDescription] = useState(''); const [saving, setSaving] = useState(false); const [error, setError] = useState('');
  async function submit(event: FormEvent) { event.preventDefault(); setSaving(true); setError(''); try { onCreated(await api.createOrganization(token, { name, description })); setName(''); setDescription(''); onClose(); } catch (cause) { setError(cause instanceof Error ? cause.message : t('errors-create-organization')); } finally { setSaving(false); } }
  return <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm"><Box component="form" onSubmit={submit}><DialogTitle>{t('recruiter-organization-setup')}</DialogTitle><DialogContent><Stack spacing={2} sx={{ pt: 1 }}>{error && <Alert severity="error">{error}</Alert>}<TextField label={t('recruiter-organization-name')} value={name} onChange={(event) => setName(event.target.value)} required /><TextField label={t('recruiter-short-description')} multiline minRows={3} value={description} onChange={(event) => setDescription(event.target.value)} /></Stack></DialogContent><DialogActions><Button onClick={onClose}>{t('common-cancel')}</Button><Button type="submit" variant="contained" disabled={saving}>{saving ? t('common-creating') : t('recruiter-create-organization')}</Button></DialogActions></Box></Dialog>;
}

function MessageDialog({ open, onClose, token, applicationId, applicantName, currentUserId }: { open: boolean; onClose: () => void; token: string; applicationId: string; applicantName: string; currentUserId: string }) {
  const { t } = useTranslation();
  const [conversationId, setConversationId] = useState<string | null>(null); const [messages, setMessages] = useState<Message[]>([]); const [body, setBody] = useState(''); const [loading, setLoading] = useState(true); const [sending, setSending] = useState(false); const [error, setError] = useState('');
  useEffect(() => { if (!open) return; setLoading(true); setError(''); api.createConversation(token, applicationId).then((conversation) => { setConversationId(conversation.id); return api.messages(token, conversation.id); }).then(setMessages).catch((cause) => setError(cause instanceof Error ? cause.message : t('errors-open-conversation'))).finally(() => setLoading(false)); }, [open, token, applicationId]);
  async function send(event: FormEvent) { event.preventDefault(); if (!body.trim() || !conversationId) return; setSending(true); try { const message = await api.sendMessage(token, conversationId, body.trim()); setMessages((items) => [...items, message]); setBody(''); } catch (cause) { setError(cause instanceof Error ? cause.message : t('errors-send-message')); } finally { setSending(false); } }
  return <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm"><DialogTitle>{t('recruiter-message-person', { name: applicantName })}</DialogTitle><DialogContent><Stack spacing={1.5} sx={{ minHeight: 260, pt: 1 }}>{error && <Alert severity="error">{error}</Alert>}{loading ? <LinearProgress /> : messages.length ? messages.map((message) => <Paper key={message.id} variant="outlined" sx={{ p: 1.5, alignSelf: message.senderId === currentUserId ? 'flex-end' : 'flex-start', maxWidth: '85%', borderRadius: 2 }}><Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>{message.body}</Typography><Typography variant="caption" color="text.secondary">{new Date(message.createdAt).toLocaleString()}</Typography></Paper>) : <Typography color="text.secondary">{t('recruiter-start-application-conversation')}</Typography>}<Box component="form" onSubmit={send} sx={{ display: 'flex', gap: 1, mt: 'auto' }}><TextField size="small" fullWidth placeholder={t('inbox-write-message')} value={body} onChange={(event) => setBody(event.target.value)} disabled={loading} /><Button type="submit" variant="contained" disabled={sending || !body.trim()}>{sending ? t('common-sending') : t('common-send')}</Button></Box></Stack></DialogContent><DialogActions><Button onClick={onClose}>{t('common-close')}</Button></DialogActions></Dialog>;
}

function TalentProfileDialog({ token, learnerId, onClose, onMessage }: { token: string; learnerId: string | null; onClose: () => void; onMessage: (profile: PublicLearnerProfile) => void }) {
  const { t } = useTranslation();
  const [profile, setProfile] = useState<PublicLearnerProfile | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!learnerId) return;
    setLoading(true); setError(''); setProfile(null);
    api.publicLearnerProfile(token, learnerId).then(setProfile).catch((cause) => setError(cause instanceof Error ? cause.message : t('errors-load-learner-profile'))).finally(() => setLoading(false));
  }, [learnerId, token]);
  return <Dialog open={Boolean(learnerId)} onClose={onClose} fullWidth maxWidth="sm"><DialogTitle>{t('recruiter-learner-profile')}</DialogTitle><DialogContent><Stack spacing={1.5} sx={{ pt: 1 }}>{loading && <LinearProgress />}{error && <Alert severity="error">{error}</Alert>}{profile && <><Typography variant="h5" fontWeight={800}>{profile.displayName}</Typography><Stack direction="row" spacing={1} flexWrap="wrap"><Chip label={`#${profile.rank ?? '—'}`} /><Chip label={t('recruiter-average-score', { value: profile.averageScore ?? 0 })} /><Chip label={t('home-sessions', { count: profile.completedSessions })} /></Stack>{profile.email && <Typography><strong>{t('auth-email')}:</strong> {profile.email}</Typography>}{profile.bio && <Typography color="text.secondary">{profile.bio}</Typography>}<Divider />{profile.cv ? <><Typography variant="subtitle1" fontWeight={750}>{profile.cv.filename}</Typography><Typography variant="body2" color="text.secondary" sx={{ whiteSpace: 'pre-wrap' }}>{profile.cv.extractedText ?? t('recruiter-no-extracted-cv')}</Typography></> : <Typography color="text.secondary">{t('profile-no-public-cv')}</Typography>}</>}</Stack></DialogContent><DialogActions>{profile && <Button variant="contained" onClick={() => onMessage(profile)}>{t('recruiter-message-learner')}</Button>}<Button onClick={onClose}>{t('common-close')}</Button></DialogActions></Dialog>;
}

function DirectMessageDialog({ token, profile, currentUserId, onClose }: { token: string; profile: PublicLearnerProfile | null; currentUserId: string; onClose: () => void }) {
  const { t } = useTranslation();
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [body, setBody] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!profile) return;
    setLoading(true); setError('');
    api.createDirectConversation(token, profile.id).then((conversation) => { setConversationId(conversation.id); return api.messages(token, conversation.id); }).then(setMessages).catch((cause) => setError(cause instanceof Error ? cause.message : t('errors-open-direct-conversation'))).finally(() => setLoading(false));
  }, [profile, token]);
  async function send(event: FormEvent) { event.preventDefault(); if (!conversationId || !body.trim()) return; setSending(true); try { const message = await api.sendMessage(token, conversationId, body.trim()); setMessages((items) => [...items, message]); setBody(''); } catch (cause) { setError(cause instanceof Error ? cause.message : t('errors-send-message')); } finally { setSending(false); } }
  return <Dialog open={Boolean(profile)} onClose={onClose} fullWidth maxWidth="sm"><DialogTitle>{t('recruiter-message-person', { name: profile?.displayName ?? t('common-learner') })}</DialogTitle><DialogContent><Stack spacing={1.5} sx={{ minHeight: 300, pt: 1 }}>{error && <Alert severity="error">{error}</Alert>}{loading ? <LinearProgress /> : messages.length ? messages.map((message) => <Paper key={message.id} variant="outlined" sx={{ p: 1.25, alignSelf: message.senderId === currentUserId ? 'flex-end' : 'flex-start', maxWidth: '85%', borderRadius: 2 }}><Typography variant="body2">{message.body}</Typography><Typography variant="caption" color="text.secondary">{new Date(message.createdAt).toLocaleString()}</Typography></Paper>) : <Typography color="text.secondary">{t('recruiter-start-direct-conversation')}</Typography>}<Box component="form" onSubmit={send} sx={{ display: 'flex', gap: 1, mt: 'auto' }}><TextField size="small" fullWidth placeholder={t('inbox-write-message')} value={body} onChange={(event) => setBody(event.target.value)} disabled={loading || !conversationId} /><Button type="submit" variant="contained" disabled={sending || !body.trim() || !conversationId}>{sending ? t('common-sending') : t('common-send')}</Button></Box></Stack></DialogContent><DialogActions><Button onClick={onClose}>{t('common-close')}</Button></DialogActions></Dialog>;
}

function RecruiterDashboardPanels({ opportunities, notifications }: { opportunities: Opportunity[]; notifications: Notification[] }) {
  const { t } = useTranslation();
  const published = opportunities.filter((item) => item.status === 'PUBLISHED').length;
  const draft = opportunities.filter((item) => item.status === 'DRAFT').length;
  const funnel = [
    { label: t('recruiter-opportunities'), value: opportunities.length, color: '#8B6BC5' },
    { label: t('recruiter-published'), value: published, color: '#B83E6B' },
    { label: t('recruiter-drafts'), value: draft, color: '#D889A6' },
    { label: t('common-notifications'), value: notifications.length, color: '#4C8D70' },
  ];
  return <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} sx={{ mt: 3 }}>
    <Card sx={{ flex: 1.1 }}><CardContent>
      <Typography variant="h6" fontWeight={800}>{t('recruiter-dashboard-activity')}</Typography>
      <Typography variant="body2" color="text.secondary">{t('recruiter-dashboard-activity-description')}</Typography>
      <Stack direction="row" alignItems="flex-end" justifyContent="center" spacing={1.5} sx={{ height: 170, mt: 2, px: 1 }}>
        {funnel.map((item, index) => <Stack key={item.label} alignItems="center" justifyContent="flex-end" spacing={.75} sx={{ flex: 1, height: '100%' }}><Box sx={{ width: `${Math.max(42, 82 - index * 12)}%`, height: `${Math.max(14, (item.value / Math.max(opportunities.length, notifications.length, 1)) * 100)}%`, minHeight: item.value ? 28 : 14, bgcolor: item.color, borderRadius: '12px 12px 4px 4px' }} /><Typography variant="caption" color="text.secondary" noWrap>{item.label}</Typography><Typography fontWeight={800}>{item.value}</Typography></Stack>)}
      </Stack>
    </CardContent></Card>
    <Card sx={{ flex: 1 }}><CardContent>
      <Stack direction="row" justifyContent="space-between" alignItems="center"><Box><Typography variant="h6" fontWeight={800}>{t('recruiter-dashboard-opportunity-list')}</Typography><Typography variant="body2" color="text.secondary">{t('recruiter-dashboard-activity-description')}</Typography></Box><WorkOutlineRoundedIcon color="primary" /></Stack>
      <Stack spacing={1} sx={{ mt: 2 }}>{opportunities.slice(0, 4).map((item) => <Paper key={item.id} variant="outlined" sx={{ p: 1.5, borderRadius: 2, bgcolor: 'rgba(255,255,255,.72)' }}><Stack direction="row" justifyContent="space-between" gap={2}><Box sx={{ minWidth: 0 }}><Typography fontWeight={750} noWrap>{item.title}</Typography><Typography variant="body2" color="text.secondary" noWrap>{item.organization.name}</Typography></Box><StatusChip status={item.status ?? 'DRAFT'} /></Stack></Paper>)}{!opportunities.length && <Typography color="text.secondary" sx={{ py: 3, textAlign: 'center' }}>{t('recruiter-dashboard-empty')}</Typography>}</Stack>
    </CardContent></Card>
  </Stack>;
}

function TalentView({ token, onOpenInbox }: { token: string; onOpenInbox: (target: InboxTarget) => void }) {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<PublicLeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  useEffect(() => { setLoading(true); setError(''); api.publicLeaderboard(token, query).then(setItems).catch((cause) => setError(cause instanceof Error ? cause.message : t('errors-load-public-talent'))).finally(() => setLoading(false)); }, [token, query]);
  return <Stack spacing={2}><PageHeader title={t('recruiter-talent-discovery')} description={t('recruiter-talent-description')} /><Card component="form" onSubmit={(event) => { event.preventDefault(); setQuery(search); }}><CardContent><Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}><TextField fullWidth size="small" label={t('recruiter-search-talent')} value={search} onChange={(event) => setSearch(event.target.value)} /><Button type="submit" variant="contained">{t('common-search')}</Button></Stack></CardContent></Card>{error && <Alert severity="error">{error}</Alert>}{loading ? <LinearProgress /> : items.length ? <Stack spacing={1.5}>{items.map((item) => <Paper key={item.id} variant="outlined" sx={{ p: 1.75, borderRadius: 2 }}><Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" gap={1.5}><Stack direction="row" spacing={1.5} alignItems="center"><Chip color={item.rank <= 3 ? 'primary' : 'default'} label={`#${item.rank}`} /><Box><Typography fontWeight={800}>{item.displayName}</Typography><Typography variant="body2" color="text.secondary">{t('recruiter-completed-sessions', { count: item.completedSessions })}</Typography></Box></Stack><Stack direction="row" spacing={1} alignItems="center"><Chip color="success" label={`${item.averageScore}/100`} /><Button size="small" onClick={() => setSelectedId(item.id)}>{t('recruiter-view-profile')}</Button></Stack></Stack></Paper>)}</Stack> : <Card><CardContent><Typography color="text.secondary">{t('recruiter-no-public-talent')}</Typography></CardContent></Card>}<TalentProfileDialog token={token} learnerId={selectedId} onClose={() => setSelectedId(null)} onMessage={(profile) => { setSelectedId(null); onOpenInbox({ kind: 'direct', participantId: profile.id }); }} /></Stack>;
}

function InboxView({ token, currentUserId, initialTarget, onTargetConsumed }: { token: string; currentUserId: string; initialTarget?: InboxTarget | null; onTargetConsumed: () => void }) {
  const { t } = useTranslation();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selected, setSelected] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [body, setBody] = useState('');
  const [loading, setLoading] = useState(false);
  const [threadLoading, setThreadLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true); setError('');
    api.conversations(token).then(async (items) => {
      if (!initialTarget) { setConversations(items); setSelected(items[0] ?? null); return; }
      const conversation = initialTarget.kind === 'application'
        ? await api.createConversation(token, initialTarget.applicationId)
        : await api.createDirectConversation(token, initialTarget.participantId);
      const merged = [conversation, ...items.filter((item) => item.id !== conversation.id)];
      setConversations(merged); setSelected(conversation); onTargetConsumed();
    }).catch((cause) => setError(cause instanceof Error ? cause.message : t('errors-load-inbox'))).finally(() => setLoading(false));
  }, [token, initialTarget, onTargetConsumed]);

  useEffect(() => {
    if (!selected) { setMessages([]); return; }
    setThreadLoading(true); setError('');
    Promise.all([api.messages(token, selected.id), api.markConversationRead(token, selected.id)])
      .then(([items]) => setMessages(items))
      .catch((cause) => setError(cause instanceof Error ? cause.message : t('errors-load-conversation')))
      .finally(() => setThreadLoading(false));
  }, [selected, token]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      api.conversations(token).then((items) => {
        setConversations(items);
        setSelected((current) => current ? items.find((item) => item.id === current.id) ?? current : items[0] ?? null);
      }).catch(() => undefined);
    }, 10000);
    return () => window.clearInterval(timer);
  }, [token]);

  useEffect(() => {
    if (!selected) return;
    const timer = window.setInterval(() => {
      const lastCreatedAt = messages.at(-1)?.createdAt;
      api.messages(token, selected.id, lastCreatedAt).then((incoming) => {
        if (!incoming.length) return;
        setMessages((current) => {
          const known = new Set(current.map((message) => message.id));
          return [...current, ...incoming.filter((message) => !known.has(message.id))];
        });
      }).catch(() => undefined);
    }, 4000);
    return () => window.clearInterval(timer);
  }, [selected, token, messages]);

  async function send(event: FormEvent) {
    event.preventDefault();
    if (!selected || !body.trim()) return;
    setSending(true);
    try { const message = await api.sendMessage(token, selected.id, body.trim()); setMessages((items) => [...items, message]); setBody(''); }
    catch (cause) { setError(cause instanceof Error ? cause.message : t('errors-send-message')); }
    finally { setSending(false); }
  }

  return (
    <Stack spacing={2}>
      <PageHeader title={t('nav-inbox')} description={t('recruiter-inbox-description')} />
      <Card>
        <CardContent sx={{ p: 0 }}>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'minmax(260px, .36fr) minmax(0, 1fr)' }, minHeight: 620 }}>
            {error && <Alert severity="error" sx={{ gridColumn: '1 / -1', m: 2 }}>{error}</Alert>}
            <Box sx={{ borderRight: { md: 1 }, borderBottom: { xs: 1, md: 0 }, borderColor: 'divider', overflowY: 'auto' }}>
              <Box sx={{ p: 2, borderBottom: 1, borderColor: 'divider' }}><Typography variant="subtitle1" fontWeight={800}>{t('recruiter-conversations')}</Typography><Typography variant="body2" color="text.secondary">{t('recruiter-thread-count', { count: conversations.length })}</Typography></Box>
              {loading ? <LinearProgress /> : conversations.length ? <List disablePadding>{conversations.map((conversation) => { const title = conversation.application?.opportunity.title ?? conversation.participants.map((participant) => participant.user.displayName).join(', '); return <ListItemButton key={conversation.id} selected={selected?.id === conversation.id} onClick={() => setSelected(conversation)}><ListItemText primary={title} secondary={conversation.messages[0]?.body ?? t('inbox-no-messages')} primaryTypographyProps={{ fontWeight: 700 }} secondaryTypographyProps={{ noWrap: true }} /></ListItemButton>; })}</List> : <Typography color="text.secondary" sx={{ display: 'block', p: 3 }}>{t('recruiter-no-conversations')}</Typography>}
            </Box>
            <Stack sx={{ p: { xs: 2, md: 3 }, minWidth: 0, minHeight: 620 }}>
              <Typography variant="h6" fontWeight={800}>{selected?.application?.opportunity.title ?? t('recruiter-select-conversation')}</Typography>
              {selected?.application?.opportunity.organization.name && <Typography variant="body2" color="text.secondary">{selected.application.opportunity.organization.name}</Typography>}
              <Divider sx={{ my: 1.5 }} />
              {selected && <><Stack spacing={1} sx={{ flex: 1, minHeight: 360, maxHeight: 440, overflowY: 'auto', pr: 1 }}>{threadLoading ? <LinearProgress /> : messages.length ? messages.map((message) => <Paper key={message.id} variant="outlined" sx={{ p: 1.25, alignSelf: message.senderId === currentUserId ? 'flex-end' : 'flex-start', maxWidth: '85%', borderRadius: 2 }}><Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>{message.body}</Typography><Typography variant="caption" color="text.secondary">{new Date(message.createdAt).toLocaleString()}</Typography></Paper>) : <Typography color="text.secondary">{t('inbox-no-messages')}</Typography>}</Stack><Box component="form" onSubmit={send} sx={{ display: 'flex', gap: 1, mt: 2 }}><TextField size="small" fullWidth placeholder={t('inbox-write-message')} value={body} onChange={(event) => setBody(event.target.value)} disabled={threadLoading || !selected} /><Button type="submit" variant="contained" disabled={sending || !body.trim()}>{sending ? t('common-sending') : t('common-send')}</Button></Box></>}
            </Stack>
          </Box>
        </CardContent>
      </Card>
    </Stack>
  );
}

function OpportunityDialog({ open, onClose, onSaved, token, organizations, initialOpportunity }: { open: boolean; onClose: () => void; onSaved?: (opportunity: Opportunity) => void; token: string; organizations: Organization[]; initialOpportunity?: Opportunity | null }) {
  const { t } = useTranslation();
  const [organizationId, setOrganizationId] = useState(''); const [title, setTitle] = useState(''); const [description, setDescription] = useState(''); const [location, setLocation] = useState(''); const [workplace, setWorkplace] = useState(''); const [requiredSkills, setRequiredSkills] = useState(''); const [preferredSkills, setPreferredSkills] = useState(''); const [requiredWeight, setRequiredWeight] = useState('70'); const [preferredWeight, setPreferredWeight] = useState('20'); const [contextWeight, setContextWeight] = useState('10'); const [matchThreshold, setMatchThreshold] = useState('60'); const [saving, setSaving] = useState(false); const [error, setError] = useState('');
  useEffect(() => {
    if (initialOpportunity) {
      setOrganizationId(initialOpportunity.organization.id);
      setTitle(initialOpportunity.title); setDescription(initialOpportunity.description); setLocation(initialOpportunity.location ?? ''); setWorkplace(initialOpportunity.workplace ?? '');
      setRequiredSkills(initialOpportunity.requiredSkills.join(', ')); setPreferredSkills(initialOpportunity.preferredSkills.join(', '));
      setRequiredWeight(String(initialOpportunity.requiredWeight)); setPreferredWeight(String(initialOpportunity.preferredWeight)); setContextWeight(String(initialOpportunity.contextWeight)); setMatchThreshold(String(initialOpportunity.matchThreshold));
    } else if (organizations[0]) setOrganizationId((current) => current || organizations[0].id);
  }, [initialOpportunity, organizations]);
  async function submit(event: FormEvent) {
    event.preventDefault(); setSaving(true); setError('');
    try {
      const input = { title, description, location, workplace, requiredSkills: requiredSkills.split(',').map((item) => item.trim()).filter(Boolean), preferredSkills: preferredSkills.split(',').map((item) => item.trim()).filter(Boolean), requiredWeight: Number(requiredWeight), preferredWeight: Number(preferredWeight), contextWeight: Number(contextWeight), matchThreshold: Number(matchThreshold) };
      const opportunity = initialOpportunity ? await api.updateOpportunity(token, initialOpportunity.id, input) : await api.createOpportunity(token, { organizationId, ...input });
      onSaved?.(opportunity); onClose();
    } catch (cause) { setError(cause instanceof Error ? cause.message : `Could not ${initialOpportunity ? 'update' : 'create'} opportunity.`); } finally { setSaving(false); }
  }
  const editing = Boolean(initialOpportunity);
  return <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm"><Box component="form" onSubmit={submit}><DialogTitle>{editing ? t('recruiter-edit-opportunity') : t('recruiter-create-opportunity')}</DialogTitle><DialogContent><Stack spacing={2} sx={{ pt: 1 }}>{error && <Alert severity="error">{error}</Alert>}{!editing && <TextField select label={t('recruiter-organization')} value={organizationId} onChange={(event) => setOrganizationId(event.target.value)} required>{organizations.map((organization) => <MenuItem key={organization.id} value={organization.id}>{organization.name}</MenuItem>)}</TextField>}<TextField label={t('recruiter-role-title')} value={title} onChange={(event) => setTitle(event.target.value)} required /><TextField label={t('recruiter-role-description')} multiline minRows={4} value={description} onChange={(event) => setDescription(event.target.value)} required /><TextField label={t('recruiter-location')} value={location} onChange={(event) => setLocation(event.target.value)} /><TextField label={t('recruiter-workplace')} placeholder={t('recruiter-workplace-placeholder')} value={workplace} onChange={(event) => setWorkplace(event.target.value)} /><TextField label={t('recruiter-required-skills')} placeholder={t('recruiter-required-skills-placeholder')} value={requiredSkills} onChange={(event) => setRequiredSkills(event.target.value)} helperText={t('recruiter-required-skills-hint')} /><TextField label={t('recruiter-preferred-skills')} placeholder={t('recruiter-preferred-skills-placeholder')} value={preferredSkills} onChange={(event) => setPreferredSkills(event.target.value)} helperText={t('recruiter-preferred-skills-hint')} /><Typography variant="subtitle2" sx={{ pt: 1 }}>{t('recruiter-transparent-matching')}</Typography><Typography variant="body2" color="text.secondary">{t('recruiter-matching-description')}</Typography><Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}><TextField type="number" label={t('recruiter-required-weight')} value={requiredWeight} onChange={(event) => setRequiredWeight(event.target.value)} inputProps={{ min: 0, max: 100 }} required /><TextField type="number" label={t('recruiter-preferred-weight')} value={preferredWeight} onChange={(event) => setPreferredWeight(event.target.value)} inputProps={{ min: 0, max: 100 }} required /><TextField type="number" label={t('recruiter-context-weight')} value={contextWeight} onChange={(event) => setContextWeight(event.target.value)} inputProps={{ min: 0, max: 100 }} required /></Stack><TextField type="number" label={t('recruiter-interview-threshold')} value={matchThreshold} onChange={(event) => setMatchThreshold(event.target.value)} inputProps={{ min: 0, max: 100 }} helperText={t('recruiter-interview-threshold-hint')} required /></Stack></DialogContent><DialogActions><Button onClick={onClose}>{t('common-cancel')}</Button><Button type="submit" variant="contained" disabled={saving || (!editing && organizations.length === 0)}>{saving ? t('common-saving') : editing ? t('common-save-changes') : t('recruiter-save-draft')}</Button></DialogActions></Box></Dialog>;
}

function ApplicationList({ token, opportunityId, onOpenInbox }: { token: string; opportunityId: string; onOpenInbox: (target: InboxTarget) => void }) {
  const { t } = useTranslation();
  const [items, setItems] = useState<RecruiterApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [invitingId, setInvitingId] = useState<string | null>(null);

  useEffect(() => {
    api.applications(token, opportunityId)
      .then(setItems)
      .catch((cause) => setError(cause instanceof Error ? cause.message : t('errors-load-applicants')))
      .finally(() => setLoading(false));
  }, [token, opportunityId]);

  if (loading) return <LinearProgress />;
  if (error) return <Alert severity="error">{error}</Alert>;
  if (!items.length) return <Typography color="text.secondary">{t('recruiter-no-applications')}</Typography>;

  async function updateStatus(item: RecruiterApplication, status: RecruiterApplication['status']) {
    try {
      const updated = await api.updateApplicationStatus(token, item.id, status);
      setItems((current) => current.map((candidate) => candidate.id === item.id ? { ...candidate, status: updated.status } : candidate));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t('errors-update-candidate'));
    }
  }

  async function invite(item: RecruiterApplication) {
    setInvitingId(item.id); setError('');
    try {
      const updated = await api.inviteToInterview(token, item.id);
      setItems((current) => current.map((candidate) => candidate.id === item.id ? { ...candidate, status: updated.status } : candidate));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t('errors-send-interview-invitation'));
    } finally { setInvitingId(null); }
  }

  return <Stack spacing={1.5}>
    {items.map((item) => <Paper key={item.id} variant="outlined" sx={{ p: 1.5, borderRadius: 2 }}>
      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" gap={2} alignItems={{ sm: 'flex-start' }}>
        <Stack direction="row" spacing={1.5} alignItems="center">
          <Chip size="small" color={item.rank <= 3 ? 'primary' : 'default'} label={`#${item.rank}`} />
          <Avatar sx={{ bgcolor: 'primary.light' }}>{item.learner.displayName.slice(0, 1).toUpperCase()}</Avatar>
          <Box><Typography fontWeight={750}>{item.learner.displayName}</Typography><Typography variant="body2" color="text.secondary">{item.learner.email}</Typography></Box>
        </Stack>
        <StatusChip status={item.status} />
      </Stack>
      <Stack direction="row" spacing={1} flexWrap="wrap" sx={{ mt: 1.5 }}>
        <Chip size="small" label={t('home-sessions', { count: item.practiceSummary.completedSessions })} />
        <Chip size="small" label={item.practiceSummary.averageScore === null ? t('recruiter-no-score') : t('recruiter-average-score', { value: item.practiceSummary.averageScore })} color={item.practiceSummary.averageScore !== null && item.practiceSummary.averageScore >= 75 ? 'success' : 'default'} />
        {item.compatibilityScore !== null && <Chip size="small" label={`CV match ${item.compatibilityScore}%`} color={item.compatibilityScore >= 60 ? 'success' : 'default'} />}
        <Button size="small" onClick={() => onOpenInbox({ kind: 'application', applicationId: item.id })}>{t('common-message')}</Button>
        {item.status !== 'REJECTED' && item.status !== 'WITHDRAWN' && <Button size="small" variant="contained" color="primary" onClick={() => invite(item)} disabled={invitingId === item.id}>{invitingId === item.id ? t('recruiter-inviting') : t('recruiter-invite-interview')}</Button>}
        {item.status !== 'SHORTLISTED' && <Button size="small" color="success" onClick={() => updateStatus(item, 'SHORTLISTED')}>{t('recruiter-shortlist')}</Button>}
        {item.status !== 'REJECTED' && <Button size="small" color="error" onClick={() => updateStatus(item, 'REJECTED')}>{t('recruiter-reject')}</Button>}
      </Stack>
      <Divider sx={{ my: 1.5 }} />
      {item.scoreBreakdown && <Stack direction="row" spacing={.75} flexWrap="wrap" sx={{ mb: 1 }} aria-label={t('recruiter-cv-score-breakdown')}><Chip size="small" variant="outlined" label={t('recruiter-score-required', { score: item.scoreBreakdown.requiredSkills, weight: item.scoreBreakdown.weights.requiredSkills })} /><Chip size="small" variant="outlined" label={t('recruiter-score-preferred', { score: item.scoreBreakdown.preferredSkills, weight: item.scoreBreakdown.weights.preferredSkills })} /><Chip size="small" variant="outlined" label={t('recruiter-score-context', { score: item.scoreBreakdown.roleContext, weight: item.scoreBreakdown.weights.roleContext })} /><Chip size="small" variant="outlined" label={t('recruiter-invite-threshold', { value: item.matchThreshold })} /></Stack>}
      {item.practiceEvidence.length > 0 && <Box sx={{ mt: 1.5, p: 1.25, bgcolor: 'action.hover', borderRadius: 2 }}><Typography variant="subtitle2" fontWeight={750}>{t('recruiter-practice-evidence')}</Typography><Stack spacing={1} sx={{ mt: 1 }}>{item.practiceEvidence.map((evidence) => <Box key={evidence.sessionId}><Stack direction="row" spacing={.75} alignItems="center" flexWrap="wrap"><Chip size="small" label={evidence.mode === 'PRESENTATION' ? t('practice-presentation') : t('practice-interview')} /><Typography variant="body2" fontWeight={700}>{evidence.title}</Typography><Typography variant="caption" color="text.secondary">{new Date(evidence.completedAt).toLocaleString()}</Typography>{evidence.score !== null && <Chip size="small" color={evidence.score >= 75 ? 'success' : 'default'} label={`${evidence.score}/100`} />}</Stack>{evidence.feedback?.summary && <Typography variant="body2" color="text.secondary" sx={{ mt: .5 }}>{evidence.feedback.summary}</Typography>}{evidence.media.length > 0 && <Stack direction="row" spacing={.5} flexWrap="wrap" sx={{ mt: .5 }}>{evidence.media.map((media) => <Chip key={`${evidence.sessionId}-${media.modality}`} size="small" variant="outlined" label={`${media.modality} · ${media.analysisStatus ?? media.status}`} />)}</Stack>}</Box>)}</Stack></Box>}
      <Typography variant="subtitle2" fontWeight={750}>{item.cv?.filename ?? t('recruiter-no-processed-cv')}</Typography>
      {item.cv?.extractedText ? <Typography variant="body2" color="text.secondary" sx={{ mt: .5, whiteSpace: 'pre-wrap' }}>{item.cv.extractedText.slice(0, 700)}{item.cv.extractedText.length > 700 ? '…' : ''}</Typography> : <Typography variant="body2" color="text.secondary">{t('recruiter-cv-upload-hint')}</Typography>}
      {item.matchingSkills.length > 0 && <Stack direction="row" spacing={.75} flexWrap="wrap" sx={{ mt: 1 }}>{item.matchingSkills.map((skill) => <Chip key={skill} size="small" label={`✓ ${skill}`} variant="outlined" color="success" />)}</Stack>}
    </Paper>)}
  </Stack>;
}

function OpportunityCard({ opportunity, token, onPublished, onEdit, onClosed, onOpenInbox }: { opportunity: Opportunity; token: string; onPublished: (opportunity: Opportunity) => void; onEdit: (opportunity: Opportunity) => void; onClosed: (opportunity: Opportunity) => void; onOpenInbox: (target: InboxTarget) => void }) {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false); const [publishing, setPublishing] = useState(false); const [closing, setClosing] = useState(false); const [error, setError] = useState('');
  async function publish() { setPublishing(true); setError(''); try { onPublished(await api.publish(token, opportunity.id)); } catch (cause) { setError(cause instanceof Error ? cause.message : t('errors-publish-opportunity')); } finally { setPublishing(false); } }
  async function close() { if (!window.confirm(t('recruiter-close-confirm'))) return; setClosing(true); setError(''); try { onClosed(await api.closeOpportunity(token, opportunity.id)); } catch (cause) { setError(cause instanceof Error ? cause.message : t('errors-close-opportunity')); } finally { setClosing(false); } }
  return <Card><CardContent><Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" gap={2}><Box sx={{ minWidth: 0 }}><Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap"><Typography variant="h6">{opportunity.title}</Typography><StatusChip status={opportunity.status ?? 'DRAFT'} /></Stack><Typography color="text.secondary" sx={{ mt: 0.5 }}>{opportunity.organization.name} · {opportunity.location || t('recruiter-location-flexible')}{opportunity.workplace ? ` · ${opportunity.workplace}` : ''}</Typography><Typography sx={{ mt: 2, whiteSpace: 'pre-wrap' }}>{opportunity.description}</Typography><Stack direction="row" spacing={1} flexWrap="wrap" sx={{ mt: 2 }}>{opportunity.requiredSkills.map((skill) => <Chip key={skill} size="small" label={skill} variant="outlined" />)}</Stack></Box><Stack direction={{ xs: 'row', sm: 'column' }} alignItems="stretch" spacing={1}><Button size="small" onClick={() => onEdit(opportunity)} disabled={opportunity.status === 'CLOSED'}>{t('common-edit')}</Button><Button size="small" startIcon={<ExpandMoreRoundedIcon sx={{ transform: expanded ? 'rotate(180deg)' : undefined }} />} onClick={() => setExpanded(!expanded)}>{expanded ? t('recruiter-hide-applicants') : t('recruiter-applicants')}</Button>{opportunity.status === 'DRAFT' && <Button size="small" variant="contained" startIcon={<PublishRoundedIcon />} onClick={publish} disabled={publishing}>{publishing ? t('recruiter-publishing') : t('common-publish')}</Button>}{opportunity.status === 'PUBLISHED' && <Button size="small" color="error" onClick={close} disabled={closing}>{closing ? t('recruiter-closing') : t('common-close')}</Button>}</Stack></Stack>{error && <Alert severity="error" sx={{ mt: 2 }}>{error}</Alert>}{expanded && <><Divider sx={{ my: 3 }} /><Typography variant="subtitle1" fontWeight={750} sx={{ mb: 1.5 }}>{t('recruiter-applicant-review')}</Typography><ApplicationList token={token} opportunityId={opportunity.id} onOpenInbox={onOpenInbox} /></>}</CardContent></Card>;
}

export default function App() {
  const { locale, setLocale, t } = useTranslation();
  useEffect(() => {
    const onCreated = (event: Event) => {
      const opportunity = (event as CustomEvent<Opportunity>).detail;
      if (opportunity) setOpportunities((items) => items.some((item) => item.id === opportunity.id) ? items : [opportunity, ...items]);
    };
    window.addEventListener('interview:opportunity-created', onCreated);
    return () => window.removeEventListener('interview:opportunity-created', onCreated);
  }, []);
  const [view, setView] = useState<RecruiterView>('dashboard');
  const [session, setSession] = useState<Session | null>(() => sessionStore.read()); const [profile, setProfile] = useState<UserProfile | null>(null); const [organizations, setOrganizations] = useState<Organization[]>([]); const [opportunities, setOpportunities] = useState<Opportunity[]>([]); const [notifications, setNotifications] = useState<Notification[]>([]); const [unreadNotifications, setUnreadNotifications] = useState(0); const [loading, setLoading] = useState(Boolean(session)); const [error, setError] = useState(''); const [dialog, setDialog] = useState<DialogKind>(null); const [editingOpportunity, setEditingOpportunity] = useState<Opportunity | null>(null); const [inboxTarget, setInboxTarget] = useState<InboxTarget | null>(null); const [anchor, setAnchor] = useState<HTMLElement | null>(null); const [notificationAnchor, setNotificationAnchor] = useState<HTMLElement | null>(null);
  useEffect(() => { if (!session) return; setLoading(true); Promise.all([api.me(session.accessToken), api.organizations(session.accessToken), api.opportunities(session.accessToken), api.notifications(session.accessToken)]).then(([nextProfile, nextOrganizations, nextOpportunities, feed]) => { setProfile(nextProfile); setOrganizations(nextOrganizations); setOpportunities(nextOpportunities); setNotifications(feed.items); setUnreadNotifications(feed.unreadCount); }).catch((cause) => { setError(cause instanceof Error ? cause.message : t('errors-session-expired')); sessionStore.clear(); setSession(null); }).finally(() => setLoading(false)); }, [session]);
  useEffect(() => {
    if (!session) return;
    const timer = window.setInterval(() => {
      api.notifications(session.accessToken)
        .then((feed) => {
          setNotifications(feed.items);
          setUnreadNotifications(feed.unreadCount);
        })
        .catch(() => undefined);
    }, 10000);
    return () => window.clearInterval(timer);
  }, [session]);
  const consumeInboxTarget = useCallback(() => setInboxTarget(null), []);
  const published = useMemo(() => opportunities.filter((item) => item.status === 'PUBLISHED').length, [opportunities]);
  if (!session) return <LoginPage onLogin={setSession} />;
  if (loading || !profile) return <LoadingState label={t('common-loading-recruiter-workspace')} />;
  const currentSession = session;
  function addOrganization(organization: Organization) { setOrganizations((items) => [organization, ...items]); }
  function addOpportunity(opportunity: Opportunity) { setOpportunities((items) => [opportunity, ...items]); }
  function updateOpportunity(next: Opportunity) { setOpportunities((items) => items.map((item) => item.id === next.id ? next : item)); }
  function openInbox(target?: InboxTarget) { setInboxTarget(target ?? null); setView('inbox'); }
  async function logout() { try { await api.logout(currentSession.refreshToken); } catch { /* local sign-out still succeeds */ } sessionStore.clear(); setSession(null); }
  async function markAllNotificationsRead() { try { await api.markAllNotificationsRead(currentSession.accessToken); setUnreadNotifications(0); setNotifications((items) => items.map((item) => ({ ...item, readAt: item.readAt ?? new Date().toISOString() }))); } catch (cause) { setError(cause instanceof Error ? cause.message : t('errors-update-notifications')); } }
  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default' }}>
      <AppBar position="sticky" color="inherit" elevation={0} sx={{ borderBottom: 1, borderColor: 'divider' }}>
        <Toolbar sx={{ gap: 2 }}>
          <Typography variant="h6" sx={{ flexGrow: 1, fontWeight: 800 }}>
            {view === 'dashboard' ? t('nav-dashboard') : view === 'opportunities' ? t('nav-opportunities') : view === 'talent' ? t('nav-talent') : t('nav-inbox')}
          </Typography>
          <Select variant="standard" value={locale} onChange={(event) => setLocale(event.target.value)} inputProps={{ 'aria-label': t('language-title') }} sx={{ minWidth: 54, fontSize: 13 }}><MenuItem value="en">EN</MenuItem><MenuItem value="vi">VI</MenuItem><MenuItem value="ja">JA</MenuItem><MenuItem value="ko">KO</MenuItem><MenuItem value="zh">ZH</MenuItem></Select>
          <Chip size="small" label={t('recruiter-workspace')} color="primary" variant="outlined" />
          <Tooltip title={t('nav-inbox')}><IconButton aria-label={t('nav-inbox')} onClick={() => setView('inbox')}><Badge badgeContent={unreadNotifications} color="error"><MailOutlineRoundedIcon /></Badge></IconButton></Tooltip>
          <Tooltip title={t('common-notifications')}><IconButton aria-label={t('common-notifications')} onClick={(event) => setNotificationAnchor(event.currentTarget)}><Badge badgeContent={unreadNotifications} color="error"><NotificationsNoneRoundedIcon /></Badge></IconButton></Tooltip>
          <Chip size="small" label={profile.displayName} sx={{ mr: 1, display: { xs: 'none', sm: 'inline-flex' } }} />
          <Tooltip title={t('common-account-actions')}><IconButton aria-label={t('common-account-actions')} onClick={(event) => setAnchor(event.currentTarget)}><ExpandMoreRoundedIcon /></IconButton></Tooltip>
          <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)}><MenuItem onClick={logout}><LogoutRoundedIcon fontSize="small" sx={{ mr: 1 }} /> {t('auth-sign-out')}</MenuItem></Menu>
          <Popover open={Boolean(notificationAnchor)} anchorEl={notificationAnchor} onClose={() => setNotificationAnchor(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }} transformOrigin={{ vertical: 'top', horizontal: 'right' }}>
            <Box sx={{ width: { xs: 320, sm: 390 }, maxWidth: 'calc(100vw - 32px)', p: 2 }}>
              <Stack direction="row" justifyContent="space-between" alignItems="center"><Typography variant="h6">{t('common-notifications')}</Typography><Button size="small" onClick={markAllNotificationsRead} disabled={!unreadNotifications}>{t('notifications-mark-all-read')}</Button></Stack>
              <Divider sx={{ my: 1 }} />
              {notifications.length ? <List dense disablePadding>{notifications.slice(0, 8).map((item) => <ListItem key={item.id} disableGutters sx={{ alignItems: 'flex-start', bgcolor: item.readAt ? 'transparent' : 'action.hover', borderRadius: 1, px: 1, mb: .5 }}><ListItemText primary={item.title} secondary={`${item.body} · ${new Date(item.createdAt).toLocaleString()}`} primaryTypographyProps={{ fontWeight: item.readAt ? 500 : 750 }} /></ListItem>)}</List> : <Typography color="text.secondary" sx={{ py: 3, textAlign: 'center' }}>{t('notifications-none')}</Typography>}
            </Box>
          </Popover>
        </Toolbar>
      </AppBar>
      <Box sx={{ display: 'flex', alignItems: 'stretch' }}>
        <RecruiterNav view={view} onView={setView} onInbox={() => setView('inbox')} />
        <Container maxWidth="xl" sx={{ py: { xs: 3, md: 5 }, flex: 1, minWidth: 0 }}>
          {error && <Alert severity="warning" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}
          {view === 'inbox' ? <InboxView token={session.accessToken} currentUserId={session.user.id} initialTarget={inboxTarget} onTargetConsumed={consumeInboxTarget} /> : view === 'talent' ? <TalentView token={session.accessToken} onOpenInbox={openInbox} /> : view === 'dashboard' ? <>
            <PageHeader title={t('recruiter-greeting', { name: profile.displayName.split(' ')[0] })} description={t('recruiter-dashboard-description')} />
            <Stack direction="row" flexWrap="wrap" spacing={2}>
              <Box sx={{ flex: '1 1 180px' }}><StatCard label={t('recruiter-organizations')} value={organizations.length} caption={t('recruiter-owned')} /></Box>
              <Box sx={{ flex: '1 1 180px' }}><StatCard label={t('recruiter-opportunities')} value={opportunities.length} caption={t('recruiter-published-count', { count: published })} color="success" /></Box>
              <Box sx={{ flex: '1 1 180px' }}><StatCard label={t('recruiter-published')} value={published} caption={t('recruiter-transparent-scores')} color="primary" /></Box>
              <Box sx={{ flex: '1 1 180px' }}><StatCard label={t('common-notifications')} value={notifications.length} caption={t('recruiter-candidate-signal')} /></Box>
            </Stack>
            <RecruiterDashboardPanels opportunities={opportunities} notifications={notifications} />
            <Card sx={{ mt: 2 }}><CardContent><Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'center' }} gap={2}><Box><Typography variant="h6" fontWeight={700}>{t('recruiter-next-action')}</Typography><Typography color="text.secondary">{t('recruiter-next-action-description')}</Typography></Box><Button variant="contained" startIcon={<WorkOutlineRoundedIcon />} onClick={() => setView('opportunities')}>{t('recruiter-open-opportunities')}</Button></Stack></CardContent></Card>
          </> : <>
            <PageHeader title={t('recruiter-talent-pipeline')} description={t('recruiter-pipeline-description')} actions={<><Button variant="outlined" startIcon={<AddBusinessRoundedIcon />} onClick={() => setDialog('organization')}>{t('recruiter-organization')}</Button><Button variant="contained" startIcon={<AddRoundedIcon />} onClick={() => setDialog('opportunity')} disabled={!organizations.length}>{t('recruiter-opportunity')}</Button></>} />
            {!organizations.length && <Alert severity="info" sx={{ mb: 2 }}>{t('recruiter-create-organization-first')}</Alert>}
            <Stack spacing={2}>{opportunities.length ? opportunities.map((opportunity) => <OpportunityCard key={opportunity.id} opportunity={opportunity} token={session.accessToken} onPublished={updateOpportunity} onEdit={(item) => { setEditingOpportunity(item); setDialog('opportunity'); }} onClosed={updateOpportunity} onOpenInbox={openInbox} />) : <Card><CardContent sx={{ py: 8, textAlign: 'center' }}><PeopleAltRoundedIcon color="disabled" sx={{ fontSize: 48 }} /><Typography variant="h6" sx={{ mt: 1 }}>{t('recruiter-pipeline-empty-title')}</Typography><Typography color="text.secondary">{t('recruiter-pipeline-empty-description')}</Typography></CardContent></Card>}</Stack>
          </>}
        </Container>
      </Box>
      <OrganizationDialog open={dialog === 'organization'} onClose={() => setDialog(null)} onCreated={addOrganization} token={session.accessToken} />
      <OpportunityDialog open={dialog === 'opportunity'} onClose={() => { setDialog(null); setEditingOpportunity(null); }} onSaved={(item) => { updateOpportunity(item); if (!editingOpportunity) addOpportunity(item); }} token={session.accessToken} organizations={organizations} initialOpportunity={editingOpportunity} />
    </Box>
  );
}
