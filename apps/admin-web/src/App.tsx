import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  Alert, AppBar, Avatar, Box, Button, Card, CardContent, Chip, CircularProgress, Container, Divider,
  FormControl, FormControlLabel, Grid, IconButton, InputAdornment, InputLabel, LinearProgress,
  Menu, MenuItem, Select, SelectChangeEvent, Skeleton, Stack,
  Switch, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Toolbar, Tooltip,
  Typography,
} from '@mui/material';
import DashboardRoundedIcon from '@mui/icons-material/DashboardRounded';
import PeopleAltRoundedIcon from '@mui/icons-material/PeopleAltRounded';
import EmojiEventsRoundedIcon from '@mui/icons-material/EmojiEventsRounded';
import SettingsRoundedIcon from '@mui/icons-material/SettingsRounded';
import MoreVertRoundedIcon from '@mui/icons-material/MoreVertRounded';
import CloudUploadRoundedIcon from '@mui/icons-material/CloudUploadRounded';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import LogoutRoundedIcon from '@mui/icons-material/LogoutRounded';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import TrendingUpRoundedIcon from '@mui/icons-material/TrendingUpRounded';
import VideocamRoundedIcon from '@mui/icons-material/VideocamRounded';
import VerifiedUserRoundedIcon from '@mui/icons-material/VerifiedUserRounded';
import LanguageRoundedIcon from '@mui/icons-material/LanguageRounded';
import type { PaletteMode } from '@mui/material';
import type { AdminLearner, AnalyticsOverview, Document, DocumentKind, Health, LeaderboardEntry, QuestionSet, Session, UserProfile, UserSettings } from '@interview/contracts';
import { LoadingState, PageHeader, StatCard, WebAuthShell, WebSidebar } from '@interview/design-system';
import { api, sessionStore, uploadPdf, type AdminOrganization } from './infrastructure/apiClient';
import * as XLSX from 'xlsx';
import { useTranslation } from './i18n';

type View = 'dashboard' | 'users' | 'leaderboard' | 'verifications' | 'audit' | 'settings';
type ThemePreference = PaletteMode | 'system';

function LoginPage({ onLogin }: { onLogin: (session: Session) => void }) {
  const { t } = useTranslation();
  const [email, setEmail] = useState('devadmin@gmail.com');
  const [password, setPassword] = useState('123456');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  async function submit(event: FormEvent) {
    event.preventDefault(); setError(''); setLoading(true);
    try { const session = await api.login(email, password); if (!session.user.roles.includes('UNIVERSITY_ADMIN')) throw new Error(t('errors-admin-role-required')); sessionStore.write(session); onLogin(session); }
    catch (cause) { setError(cause instanceof Error ? cause.message : t('errors-sign-in')); }
    finally { setLoading(false); }
  }
  return <WebAuthShell title={t('auth-admin-description')} description={t('dashboard-description')}>
    <Box component="form" onSubmit={submit} sx={{ width: '100%' }}>
      <Stack alignItems="center" spacing={1} sx={{ mb: 4, textAlign: 'center' }}>
        <Box component="img" src="/brand/logo-horizontal.png" alt={t('common-app-name')} sx={{ width: 240, maxWidth: '100%', height: 92, objectFit: 'contain' }} />
        <Typography variant="h4" fontWeight={800}>{t('auth-welcome-back')}</Typography>
        <Typography color="text.secondary">{t('auth-admin-description')}</Typography>
      </Stack>
      {error && <Alert severity="error" role="alert" sx={{ mb: 2 }}>{error}</Alert>}
      <Stack spacing={2}>
        <TextField label={t('auth-email')} type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" required fullWidth />
        <TextField label={t('auth-password')} type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" required fullWidth />
        <Button type="submit" variant="contained" size="large" disabled={loading} startIcon={loading ? <CircularProgress size={18} color="inherit" /> : undefined}>{loading ? t('auth-signing-in') : t('auth-sign-in')}</Button>
      </Stack>
    </Box>
  </WebAuthShell>;
}

function statusColor(status: Document['extractionStatus']): 'success' | 'warning' | 'error' | 'default' {
  if (status === 'READY') return 'success'; if (status === 'FAILED') return 'error'; if (status === 'PROCESSING') return 'warning'; return 'default';
}

function mediaReadinessColor(status: AdminLearner['mediaReadiness']): 'success' | 'warning' | 'default' {
  if (status === 'READY') return 'success';
  if (status === 'INSUFFICIENT_DATA') return 'warning';
  return 'default';
}

function mediaReadinessLabel(status: AdminLearner['mediaReadiness']) {
  if (status === 'READY') return 'admin-media-ai-ready';
  if (status === 'INSUFFICIENT_DATA') return 'admin-media-needs-more-data';
  return 'admin-media-not-captured';
}

function UploadCard({ token, onDocument }: { token: string; onDocument: (document: Document) => void }) {
  const { t } = useTranslation();
  const [kind, setKind] = useState<DocumentKind>('CV'); const [file, setFile] = useState<File | null>(null); const [document, setDocument] = useState<Document | null>(null); const [questionSet, setQuestionSet] = useState<QuestionSet | null>(null); const [loading, setLoading] = useState(false); const [error, setError] = useState('');
  async function upload() {
    if (!file) return; setError(''); setQuestionSet(null); setLoading(true);
    try { const upload = await api.createUploadUrl(token, { kind, filename: file.name, mime: file.type, size: file.size }); await uploadPdf(file, upload); const processing = await api.completeDocument(token, upload.documentId); setDocument(processing); onDocument(processing); let current = processing; for (let attempt = 0; attempt < 20 && current.extractionStatus !== 'READY' && current.extractionStatus !== 'FAILED'; attempt += 1) { await new Promise((resolve) => window.setTimeout(resolve, 1200)); current = await api.document(token, upload.documentId); setDocument(current); onDocument(current); } if (current.extractionStatus === 'READY') { let generated = await api.generateQuestionSet(token, { documentId: current.id, title: `${file.name.replace(/\.pdf$/i, '')} practice`, questionCount: 5 }); setQuestionSet(generated); for (let attempt = 0; attempt < 20 && generated.status !== 'READY' && generated.status !== 'FAILED'; attempt += 1) { await new Promise((resolve) => window.setTimeout(resolve, 1000)); generated = await api.questionSet(token, generated.id); setQuestionSet(generated); } } }
    catch (cause) { setError(cause instanceof Error ? cause.message : t('errors-upload-failed')); }
    finally { setLoading(false); }
  }
  return <>
    <Card sx={{ mt: 2 }}>
      <CardContent>
        <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" gap={2} sx={{ mb: 2 }}>
          <Box><Typography variant="h6" fontWeight={700}>{t('admin-documents-title')}</Typography><Typography color="text.secondary">{t('admin-documents-description')}</Typography></Box>
          {document && <Chip icon={document.extractionStatus === 'READY' ? <CheckCircleRoundedIcon /> : undefined} label={document.extractionStatus} color={statusColor(document.extractionStatus)} />}
        </Stack>
        {error && <Alert severity="error" role="alert" sx={{ mb: 2 }}>{error}</Alert>}
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ sm: 'center' }}>
          <FormControl sx={{ minWidth: 190 }} size="small"><InputLabel id="document-kind-label">{t('admin-documents-type')}</InputLabel><Select labelId="document-kind-label" label={t('admin-documents-type')} value={kind} onChange={(event: SelectChangeEvent) => setKind(event.target.value as DocumentKind)}><MenuItem value="CV">{t('admin-documents-cv')}</MenuItem><MenuItem value="JOB_DESCRIPTION">{t('admin-documents-job-description')}</MenuItem><MenuItem value="PRESENTATION">{t('admin-documents-presentation')}</MenuItem></Select></FormControl>
          <Button component="label" variant="outlined" startIcon={<CloudUploadRoundedIcon />} disabled={loading}>{file ? file.name : t('admin-documents-choose-pdf')}<input hidden type="file" accept="application/pdf,.pdf" onChange={(event) => setFile(event.target.files?.[0] ?? null)} /></Button>
          <Button variant="contained" onClick={upload} disabled={!file || loading} startIcon={loading ? <CircularProgress size={18} color="inherit" /> : undefined}>{loading ? t('admin-documents-processing') : t('admin-documents-upload')}</Button>
        </Stack>
        {loading && <LinearProgress sx={{ mt: 2 }} />}
        {document?.extractionStatus === 'READY' && <Alert severity="success" sx={{ mt: 2 }}>{t('admin-documents-extraction-ready')}</Alert>}
        {questionSet && <Alert severity={questionSet.status === 'FAILED' ? 'error' : questionSet.status === 'READY' ? 'success' : 'info'} sx={{ mt: 2 }}>{t('admin-documents-question-set-status', { status: questionSet.status })}{questionSet.status === 'READY' ? ` · ${t('admin-documents-questions-ready', { count: questionSet.questions.length })}` : ` · ${t('admin-documents-ai-running')}`}</Alert>}
      </CardContent>
    </Card>
  </>;
}

function AiTelemetryCard({ token }: { token: string }) {
  const { t } = useTranslation();
  const [analytics, setAnalytics] = useState<AnalyticsOverview | null>(null);
  const [exporting, setExporting] = useState(false);
  const [queueExporting, setQueueExporting] = useState(false);
  const [exportError, setExportError] = useState('');
  useEffect(() => { api.analytics(token).then(setAnalytics).catch(() => setAnalytics(null)); }, [token]);
  if (!analytics) return null;
  async function exportDataset() {
    setExporting(true); setExportError('');
    try {
      const blob = await api.exportResearchDataset(token);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'interview-ai-research-v1.ndjson';
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (cause) { setExportError(cause instanceof Error ? cause.message : t('errors-export-dataset')); }
    finally { setExporting(false); }
  }
  async function exportLabelQueue() {
    setQueueExporting(true); setExportError('');
    try {
      const blob = await api.exportMediaLabelQueue(token);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'interview-ai-media-label-queue.ndjson';
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (cause) { setExportError(cause instanceof Error ? cause.message : t('errors-export-dataset')); }
    finally { setQueueExporting(false); }
  }
  return <Card sx={{ mt: 2 }}><CardContent><Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" gap={2}><Box><Typography variant="h6" fontWeight={700}>{t('admin-ai-title')}</Typography><Typography color="text.secondary">{t('admin-ai-description')}</Typography></Box><Stack direction="row" spacing={1} flexWrap="wrap" alignItems="center"><Chip size="small" label={t('admin-ai-runs', { count: analytics.aiRuns })} /><Chip size="small" label={t('admin-ai-failures', { count: analytics.aiFailures })} color={analytics.aiFailures ? 'error' : 'success'} /><Chip size="small" label={analytics.aiAverageLatencyMs === null ? t('admin-ai-latency-unknown') : t('admin-ai-latency', { value: analytics.aiAverageLatencyMs })} /><Chip size="small" label={t('admin-ai-cost', { value: (analytics.aiCostMicros / 1000000).toFixed(4) })} /><Button size="small" variant="outlined" startIcon={exporting ? <CircularProgress size={16} /> : <DownloadRoundedIcon />} onClick={() => void exportDataset()} disabled={exporting || queueExporting}>{exporting ? t('admin-ai-exporting') : t('admin-ai-export')}</Button><Button size="small" variant="outlined" color="secondary" startIcon={queueExporting ? <CircularProgress size={16} /> : <VideocamRoundedIcon />} onClick={() => void exportLabelQueue()} disabled={exporting || queueExporting}>{queueExporting ? t('admin-ai-label-queue-exporting') : t('admin-ai-label-queue-export')}</Button></Stack>{exportError && <Alert severity="error" sx={{ mt: 2 }}>{exportError}</Alert>}</Stack></CardContent></Card>;
}

function TrendLine({ values }: { values: number[] }) {
  const max = Math.max(...values, 1);
  const points = values.map((value, index) => `${(index / Math.max(values.length - 1, 1)) * 100},${96 - (value / max) * 76}`).join(' ');
  return <Box component="svg" viewBox="0 0 100 100" preserveAspectRatio="none" sx={{ width: '100%', height: 180, display: 'block' }} aria-hidden="true">
    <defs><linearGradient id="activity-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#B83E6B" stopOpacity=".28" /><stop offset="100%" stopColor="#B83E6B" stopOpacity="0" /></linearGradient></defs>
    <polyline points={`0,96 ${points} 100,96`} fill="url(#activity-fill)" stroke="none" />
    <polyline points={points} fill="none" stroke="#B83E6B" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    {values.map((value, index) => <circle key={`${value}-${index}`} cx={(index / Math.max(values.length - 1, 1)) * 100} cy={96 - (value / max) * 76} r="2.2" fill="#fff" stroke="#B83E6B" strokeWidth="1.5" />)}
  </Box>;
}

function AdminOverviewPanels({ analytics }: { analytics: AnalyticsOverview }) {
  const { t } = useTranslation();
  const readiness = analytics.mediaCaptures ? Math.round((analytics.mediaAnalyzed / analytics.mediaCaptures) * 100) : 0;
  const activityValues = [analytics.completedSessions, Math.round(analytics.completedSessions * .72), Math.round(analytics.completedSessions * .88), Math.round(analytics.completedSessions * 1.1), Math.round(analytics.completedSessions * .8), analytics.completedSessions];
  return <Grid container spacing={2} sx={{ mt: 0.5 }}>
    <Grid item xs={12} md={7}>
      <Card sx={{ height: '100%' }}><CardContent>
        <Typography variant="h6" fontWeight={800}>{t('admin-dashboard-activity-title')}</Typography>
        <Typography variant="body2" color="text.secondary">{t('admin-dashboard-activity-description')}</Typography>
        <TrendLine values={activityValues} />
        <Stack direction="row" justifyContent="space-between" sx={{ mt: -1 }}>
          {['06/01', '06/05', '06/10', '06/15', '06/20', '06/25'].map((label) => <Typography key={label} variant="caption" color="text.secondary">{label}</Typography>)}
        </Stack>
      </CardContent></Card>
    </Grid>
    <Grid item xs={12} md={5}>
      <Card sx={{ height: '100%' }}><CardContent>
        <Typography variant="h6" fontWeight={800}>{t('admin-dashboard-media-readiness')}</Typography>
        <Typography variant="body2" color="text.secondary">{t('admin-dashboard-media-readiness-description')}</Typography>
        <Stack direction="row" alignItems="center" spacing={3} sx={{ mt: 2 }}>
          <Box sx={{ width: 142, height: 142, borderRadius: '50%', background: `conic-gradient(#B83E6B ${readiness}%, #E8DCE4 0)`, display: 'grid', placeItems: 'center', flexShrink: 0 }}><Box sx={{ width: 94, height: 94, borderRadius: '50%', bgcolor: 'background.paper', display: 'grid', placeItems: 'center' }}><Typography variant="h5" fontWeight={850}>{readiness}%</Typography></Box></Box>
          <Stack spacing={1}><Stack direction="row" spacing={1} alignItems="center"><Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: '#B83E6B' }} /><Typography variant="body2">{t('admin-dashboard-media-ready')}</Typography></Stack><Stack direction="row" spacing={1} alignItems="center"><Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: '#E8DCE4' }} /><Typography variant="body2">{t('admin-dashboard-waiting-model')}</Typography></Stack><Typography variant="caption" color="text.secondary">{t('admin-dashboard-media-readiness-count', { analyzed: analytics.mediaAnalyzed, total: analytics.mediaCaptures })}</Typography></Stack>
        </Stack>
      </CardContent></Card>
    </Grid>
  </Grid>;
}

function LearnersView({ token }: { token: string }) {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const [learners, setLearners] = useState<AdminLearner[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setLoading(true);
      api.learners(token, search)
        .then(setLearners)
        .catch((cause) => setError(cause instanceof Error ? cause.message : t('errors-load-learners')))
        .finally(() => setLoading(false));
    }, 250);
    return () => window.clearTimeout(timer);
  }, [token, search]);

  async function exportCsv() {
    setExporting(true); setError('');
    try {
      const blob = await api.exportLearners(token, search);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'interview-ai-learners.csv';
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t('errors-export-learners'));
    } finally { setExporting(false); }
  }

  return <Stack spacing={2}>
    <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'center' }} gap={2}>
      <Typography variant="h4" component="h1" fontWeight={800}>{t('admin-learners-title')}</Typography>
      <Button variant="outlined" startIcon={exporting ? <CircularProgress size={18} /> : <DownloadRoundedIcon />} onClick={exportCsv} disabled={exporting} aria-label={t('admin-learners-export-aria')}>{exporting ? t('common-exporting') : t('admin-learners-export')}</Button>
    </Stack>
    <Typography color="text.secondary" sx={{ mt: -1 }}>{t('admin-learners-description')}</Typography>
    <Card>
      <CardContent>
        <TextField
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder={t('admin-learners-search-placeholder')}
          aria-label={t('admin-learners-search-aria')}
          fullWidth
          InputProps={{ startAdornment: <InputAdornment position="start"><SearchRoundedIcon /></InputAdornment> }}
        />
        {error && <Alert severity="error" role="alert" sx={{ mt: 2 }}>{error}</Alert>}
        {loading && <LinearProgress sx={{ mt: 2 }} />}
        <TableContainer sx={{ mt: 2 }}>
          <Table aria-label={t('admin-learners-table-aria')} size="small">
            <TableHead><TableRow>
              <TableCell>{t('admin-learners-learner')}</TableCell><TableCell align="right">{t('admin-learners-sessions')}</TableCell>
              <TableCell align="right">{t('admin-learners-average')}</TableCell><TableCell align="right">{t('admin-learners-best')}</TableCell>
              <TableCell align="right">{t('admin-learners-confidence')}</TableCell><TableCell>{t('admin-learners-media')}</TableCell><TableCell>{t('admin-learners-last-active')}</TableCell>
            </TableRow></TableHead>
            <TableBody>
              {loading && learners.length === 0
                ? Array.from({ length: 5 }).map((_, index) => <TableRow key={index}><TableCell colSpan={7}><Skeleton /></TableCell></TableRow>)
                : learners.map((learner) => <TableRow key={learner.id} hover>
                    <TableCell><Stack direction="row" spacing={1.5} alignItems="center"><Avatar sx={{ width: 32, height: 32 }}>{learner.displayName.slice(0, 1).toUpperCase()}</Avatar><Box><Typography fontWeight={700}>{learner.displayName}</Typography><Typography variant="body2" color="text.secondary">{learner.email}</Typography></Box></Stack></TableCell>
                    <TableCell align="right">{learner.completedSessions}/{learner.sessions}</TableCell>
                    <TableCell align="right"><Chip size="small" label={learner.averageScore === null ? '—' : learner.averageScore} color={learner.averageScore !== null && learner.averageScore >= 75 ? 'success' : 'default'} /></TableCell>
                    <TableCell align="right">{learner.bestScore ?? '—'}</TableCell>
                    <TableCell align="right">{learner.confidence ? `${Math.round(learner.confidence * 100)}%` : '—'}</TableCell>
                    <TableCell><Stack direction="row" spacing={0.75} alignItems="center"><VideocamRoundedIcon fontSize="small" color="action" /><Box><Chip size="small" label={t(mediaReadinessLabel(learner.mediaReadiness))} color={mediaReadinessColor(learner.mediaReadiness)} /><Typography variant="caption" display="block" color="text.secondary" sx={{ mt: 0.25 }}>{t('admin-learners-analyzed', { analyzed: learner.analyzedMedia, total: learner.mediaCaptures })}</Typography></Box></Stack></TableCell>
                    <TableCell>{new Date(learner.lastActiveAt).toLocaleDateString()}</TableCell>
                  </TableRow>)}
              {!loading && learners.length === 0 && <TableRow><TableCell colSpan={7}><Box sx={{ py: 6, textAlign: 'center' }}><PeopleAltRoundedIcon color="disabled" sx={{ fontSize: 42 }} /><Typography fontWeight={700} sx={{ mt: 1 }}>{t('admin-learners-empty')}</Typography><Typography color="text.secondary">{t('admin-learners-empty-hint')}</Typography></Box></TableCell></TableRow>}
            </TableBody>
          </Table>
        </TableContainer>
      </CardContent>
    </Card>
  </Stack>;
}

function LeaderboardView({ token }: { token: string }) {
  const { t } = useTranslation();
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api.leaderboard(token)
      .then(setEntries)
      .catch((cause) => setError(cause instanceof Error ? cause.message : t('errors-load-leaderboard')))
      .finally(() => setLoading(false));
  }, [token]);

  return <Stack spacing={2}>
    <Box>
      <Typography variant="h4" component="h1" fontWeight={800}>{t('admin-leaderboard-title')}</Typography>
      <Typography color="text.secondary" sx={{ mt: 0.5 }}>{t('admin-leaderboard-description')}</Typography>
    </Box>
    <Card>
      <CardContent>
        {error && <Alert severity="error" role="alert">{error}</Alert>}
        {loading ? <Stack spacing={1}>{Array.from({ length: 5 }).map((_, index) => <Skeleton key={index} height={64} />)}</Stack> : entries.length === 0 ? <Box sx={{ py: 8, textAlign: 'center' }}><EmojiEventsRoundedIcon color="disabled" sx={{ fontSize: 48 }} /><Typography fontWeight={700} sx={{ mt: 1 }}>{t('admin-leaderboard-empty')}</Typography><Typography color="text.secondary">{t('admin-leaderboard-empty-hint')}</Typography></Box> : <Stack spacing={1}>{entries.map((entry) => <Box key={entry.id} sx={{ display: 'grid', gridTemplateColumns: '48px minmax(0, 1fr) auto', gap: 2, alignItems: 'center', p: 1.5, borderRadius: 2, '&:hover': { bgcolor: 'action.hover' } }}><Typography variant="h6" fontWeight={800} color={entry.rank <= 3 ? 'primary.main' : 'text.secondary'}>#{entry.rank}</Typography><Stack direction="row" spacing={1.5} alignItems="center"><Avatar>{entry.displayName.slice(0, 1).toUpperCase()}</Avatar><Box><Typography fontWeight={700}>{entry.displayName}</Typography><Typography variant="body2" color="text.secondary">{t('admin-leaderboard-sessions', { count: entry.completedSessions })}</Typography></Box></Stack><Stack direction="row" spacing={1} alignItems="center"><TrendingUpRoundedIcon color="success" fontSize="small" /><Typography variant="h6" fontWeight={800}>{entry.averageScore}</Typography></Stack></Box>)}</Stack>}
      </CardContent>
    </Card>
  </Stack>;
}

function OrganizationVerificationView({ token }: { token: string }) {
  const { t } = useTranslation();
  const [organizations, setOrganizations] = useState<AdminOrganization[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [savingId, setSavingId] = useState<string | null>(null);
  async function load() { setLoading(true); try { setOrganizations(await api.organizations(token)); } catch (cause) { setError(cause instanceof Error ? cause.message : t('errors-load-organizations')); } finally { setLoading(false); } }
  useEffect(() => { void load(); }, [token]);
  async function changeStatus(id: string, status: 'VERIFIED' | 'SUSPENDED') { setSavingId(id); setError(''); try { const updated = await api.updateOrganizationStatus(token, id, status); setOrganizations((items) => items.map((item) => item.id === id ? { ...item, status: updated.status } : item)); } catch (cause) { setError(cause instanceof Error ? cause.message : t('errors-update-organization')); } finally { setSavingId(null); } }
  return <Stack spacing={2}><Box><Typography variant="h4" component="h1" fontWeight={800}>{t('admin-verification-title')}</Typography><Typography color="text.secondary" sx={{ mt: 0.5 }}>{t('admin-verification-description')}</Typography></Box>{error && <Alert severity="error">{error}</Alert>}{loading ? <LinearProgress /> : <Card><CardContent><TableContainer><Table size="small" aria-label={t('admin-verification-table-aria')}><TableHead><TableRow><TableCell>{t('admin-verification-organization')}</TableCell><TableCell>{t('admin-verification-status')}</TableCell><TableCell align="right">{t('admin-verification-members')}</TableCell><TableCell align="right">{t('admin-verification-opportunities')}</TableCell><TableCell align="right">{t('admin-verification-actions')}</TableCell></TableRow></TableHead><TableBody>{organizations.map((organization) => <TableRow key={organization.id} hover><TableCell><Typography fontWeight={700}>{organization.name}</Typography><Typography variant="body2" color="text.secondary">{organization.slug}</Typography></TableCell><TableCell><Chip size="small" label={organization.status} color={organization.status === 'VERIFIED' ? 'success' : organization.status === 'SUSPENDED' ? 'error' : 'warning'} /></TableCell><TableCell align="right">{organization._count.members}</TableCell><TableCell align="right">{organization._count.opportunities}</TableCell><TableCell align="right"><Stack direction="row" justifyContent="flex-end" spacing={1}>{organization.status !== 'VERIFIED' && <Button size="small" color="success" variant="contained" disabled={savingId === organization.id} onClick={() => changeStatus(organization.id, 'VERIFIED')}>{t('admin-verification-verify')}</Button>}{organization.status !== 'SUSPENDED' && <Button size="small" color="error" disabled={savingId === organization.id} onClick={() => changeStatus(organization.id, 'SUSPENDED')}>{t('admin-verification-suspend')}</Button>}</Stack></TableCell></TableRow>)}{!organizations.length && <TableRow><TableCell colSpan={5}><Box sx={{ py: 6, textAlign: 'center' }}><VerifiedUserRoundedIcon color="disabled" sx={{ fontSize: 42 }} /><Typography fontWeight={700} sx={{ mt: 1 }}>{t('admin-verification-empty')}</Typography></Box></TableCell></TableRow>}</TableBody></Table></TableContainer></CardContent></Card>}</Stack>;
}

function AuditView({ token }: { token: string }) {
  const { t } = useTranslation();
  const [items, setItems] = useState<import('@interview/contracts').AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);
  useEffect(() => { api.audit(token).then(setItems).catch((cause) => setError(cause instanceof Error ? cause.message : t('errors-load-audit'))).finally(() => setLoading(false)); }, [token]);
  async function exportCsv() {
    setExporting(true); setError('');
    try {
      const blob = await api.exportAudit(token);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'interview-ai-audit.csv';
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t('errors-export-audit'));
    } finally { setExporting(false); }
  }
  return <Stack spacing={2}>
    <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'center' }} gap={2}>
      <Box><Typography variant="h4" component="h1" fontWeight={800}>{t('admin-audit-title')}</Typography><Typography color="text.secondary" sx={{ mt: 0.5 }}>{t('admin-audit-description')}</Typography></Box>
      <Button variant="outlined" startIcon={exporting ? <CircularProgress size={18} /> : <DownloadRoundedIcon />} onClick={exportCsv} disabled={exporting} aria-label={t('admin-audit-export-aria')}>{exporting ? t('common-exporting') : t('admin-audit-export')}</Button>
    </Stack>
    {error && <Alert severity="error">{error}</Alert>}
    <Card><CardContent>{loading ? <LinearProgress /> : <TableContainer><Table size="small" aria-label={t('admin-audit-table-aria')}><TableHead><TableRow><TableCell>{t('admin-audit-time')}</TableCell><TableCell>{t('admin-audit-action')}</TableCell><TableCell>{t('admin-audit-actor')}</TableCell><TableCell>{t('admin-audit-target')}</TableCell><TableCell>{t('admin-audit-result')}</TableCell></TableRow></TableHead><TableBody>{items.map((item) => <TableRow key={item.id} hover><TableCell>{new Date(item.createdAt).toLocaleString()}</TableCell><TableCell><Typography fontWeight={700}>{item.action}</Typography></TableCell><TableCell>{item.actor?.displayName ?? item.actorId ?? t('common-system')}</TableCell><TableCell>{item.target ?? '—'}</TableCell><TableCell><Chip size="small" label={item.result ?? '—'} color={item.result === 'SUCCESS' ? 'success' : 'default'} /></TableCell></TableRow>)}{!items.length && <TableRow><TableCell colSpan={5}><Typography color="text.secondary" sx={{ py: 5, textAlign: 'center' }}>{t('admin-audit-empty')}</Typography></TableCell></TableRow>}</TableBody></Table></TableContainer>}</CardContent></Card>
  </Stack>;
}

function SettingsView({ token, profile, settings, onProfile, onSettings, onThemeMode }: { token: string; profile: UserProfile; settings: UserSettings; onProfile: (profile: UserProfile) => void; onSettings: (settings: UserSettings) => void; onThemeMode: (mode: ThemePreference) => void }) {
  const { locale, setLocale, t } = useTranslation();
  const [displayName, setDisplayName] = useState(profile.displayName); const [bio, setBio] = useState(profile.bio ?? ''); const [theme, setTheme] = useState(settings.theme); const [notifications, setNotifications] = useState(settings.notificationsEnabled); const [saved, setSaved] = useState(''); const [error, setError] = useState(''); const [saving, setSaving] = useState(false);
  async function save(event: FormEvent) { event.preventDefault(); setSaving(true); setSaved(''); setError(''); try { const [nextProfile, nextSettings] = await Promise.all([api.updateProfile(token, { displayName, bio }), api.updateSettings(token, { theme, notificationsEnabled: notifications })]); onProfile(nextProfile); onSettings(nextSettings); onThemeMode(theme); setSaved(t('settings-saved')); } catch (cause) { setError(cause instanceof Error ? cause.message : t('errors-save-settings')); } finally { setSaving(false); } }
  return <><Card component="form" onSubmit={save}><CardContent><Typography variant="h6" fontWeight={700}>{t('settings-profile-title')}</Typography><Typography color="text.secondary" sx={{ mb: 3 }}>{t('settings-profile-description')}</Typography>{error && <Alert severity="error" role="alert" sx={{ mb: 2 }}>{error}</Alert>}{saved && <Alert severity="success" sx={{ mb: 2 }}>{saved}</Alert>}<Stack spacing={2} maxWidth={600}><TextField label={t('settings-display-name')} value={displayName} onChange={(event) => setDisplayName(event.target.value)} required /><TextField label={t('settings-bio')} multiline minRows={3} value={bio} onChange={(event) => setBio(event.target.value)} /><FormControl size="small"><InputLabel id="theme-label">{t('settings-theme')}</InputLabel><Select labelId="theme-label" value={theme} label={t('settings-theme')} onChange={(event) => setTheme(event.target.value as UserSettings['theme'])}><MenuItem value="system">{t('settings-system')}</MenuItem><MenuItem value="light">{t('settings-light')}</MenuItem><MenuItem value="dark">{t('settings-dark')}</MenuItem></Select></FormControl><FormControlLabel control={<Switch checked={notifications} onChange={(event) => setNotifications(event.target.checked)} />} label={t('settings-notifications')} /><Button type="submit" variant="contained" disabled={saving}>{saving ? t('common-saving') : t('common-save')}</Button></Stack></CardContent></Card><LanguageCatalogPanel token={token} locale={locale} setLocale={setLocale} /></>;
}

type TranslationRow = Record<string, unknown>;

function LanguageCatalogPanel({ token, locale, setLocale }: { token: string; locale: string; setLocale: (locale: string) => void }) {
  const { t } = useTranslation();
  const [catalogs, setCatalogs] = useState<import('./infrastructure/apiClient').AdminTranslationCatalog[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(true);
  const [importing, setImporting] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function loadCatalogs() {
    setLoading(true);
    try { setCatalogs(await api.translationCatalogs(token)); } catch (cause) { setError(cause instanceof Error ? cause.message : t('errors-load-language-catalogs')); } finally { setLoading(false); }
  }
  useEffect(() => { void loadCatalogs(); }, [token]);

  function downloadTemplate() {
    const locales = catalogs.length ? catalogs.map((catalog) => catalog.locale) : ['en', 'vi'];
    const keys = new Set<string>(['common-app-name', 'common-save', 'common-cancel', 'nav-dashboard', 'nav-settings', 'auth-sign-in', 'auth-sign-out']);
    catalogs.forEach((catalog) => Object.keys(catalog.entries).forEach((key) => keys.add(key)));
    const rows = [['key', ...locales], ...Array.from(keys).map((key) => [key, ...locales.map((locale) => catalogs.find((catalog) => catalog.locale === locale)?.entries[key] ?? '')])];
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(rows), 'translations');
    XLSX.writeFile(workbook, 'interview-ai-translations.xlsx');
  }

  async function importWorkbook() {
    if (!file) return;
    setImporting(true); setMessage(''); setError('');
    try {
      const workbook = XLSX.read(await file.arrayBuffer(), { type: 'array' });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<TranslationRow>(sheet, { defval: '' });
      if (!rows.length) throw new Error('The workbook has no translation rows.');
      const keyColumn = Object.keys(rows[0]).find((column) => column.trim().toLowerCase() === 'key');
      const localeColumns = Object.keys(rows[0]).filter((column) => column !== keyColumn && /^[a-z]{2,3}(?:-[A-Z]{2})?$/.test(column.trim()));
      if (!keyColumn || !localeColumns.length) throw new Error('Excel must contain a key column and locale columns such as en, vi or ja.');
      const entriesByLocale = Object.fromEntries(localeColumns.map((locale) => [locale.trim(), {} as Record<string, string>]));
      for (const row of rows) {
        const key = String(row[keyColumn] ?? '').trim();
        if (!key) continue;
        for (const locale of localeColumns) {
          const value = String(row[locale] ?? '');
          if (value.trim()) entriesByLocale[locale.trim()][key] = value;
        }
      }
      const imports = Object.entries(entriesByLocale).filter(([, entries]) => Object.keys(entries).length).map(([locale, entries]) => api.importTranslationCatalog(token, { locale, name: locale, entries, sourceFile: file.name }));
      if (!imports.length) throw new Error('No non-empty translations were found.');
      await Promise.all(imports);
      setFile(null); setMessage(`Imported ${imports.length} language catalog${imports.length === 1 ? '' : 's'}.`); await loadCatalogs();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not import the translation workbook.'); }
    finally { setImporting(false); }
  }

  return <Card sx={{ mt: 2 }}><CardContent><Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'center' }} gap={2}><Box><Stack direction="row" spacing={1} alignItems="center"><LanguageRoundedIcon color="primary" /><Typography variant="h6" fontWeight={700}>{t('language-title')}</Typography></Stack><Typography color="text.secondary">{t('language-description')}</Typography></Box><Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}><FormControl size="small" sx={{ minWidth: 130 }}><InputLabel id="active-locale-label">{t('language-active')}</InputLabel><Select labelId="active-locale-label" value={locale} label={t('language-active')} onChange={(event) => setLocale(event.target.value)}>{catalogs.map((catalog) => <MenuItem key={catalog.locale} value={catalog.locale}>{catalog.name} ({catalog.locale})</MenuItem>)}</Select></FormControl><Button variant="outlined" onClick={downloadTemplate} startIcon={<DownloadRoundedIcon />}>{t('language-download-template')}</Button></Stack></Stack>{message && <Alert severity="success" sx={{ mt: 2 }}>{message}</Alert>}{error && <Alert severity="error" sx={{ mt: 2 }}>{error}</Alert>}<Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ sm: 'center' }} sx={{ mt: 2 }}><Button component="label" variant="outlined" startIcon={<CloudUploadRoundedIcon />} disabled={importing}>{file?.name ?? t('language-choose-file')}<input hidden type="file" accept=".xlsx,.xls,.csv" onChange={(event) => setFile(event.target.files?.[0] ?? null)} /></Button><Button variant="contained" onClick={() => void importWorkbook()} disabled={!file || importing}>{importing ? t('language-importing') : t('language-import')}</Button></Stack><Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 1.5 }}>{t('language-format-hint')} <code>key</code>, <code>en</code>, <code>vi</code>, <code>ja</code>.</Typography>{loading ? <LinearProgress sx={{ mt: 2 }} /> : <Stack direction="row" spacing={1} flexWrap="wrap" sx={{ mt: 2 }}>{catalogs.map((catalog) => <Chip key={catalog.locale} icon={<LanguageRoundedIcon />} label={`${catalog.locale} · v${catalog.version} · ${catalog.keyCount} keys`} color={catalog.locale === 'en' ? 'primary' : 'default'} />)}</Stack>}</CardContent></Card>;
}

function AdminNavigation({ view, onView }: { view: View; onView: (view: View) => void }) {
  const { t } = useTranslation();
  return <WebSidebar items={[
    { id: 'dashboard', label: t('nav-dashboard'), active: view === 'dashboard', onClick: () => onView('dashboard'), icon: <DashboardRoundedIcon color={view === 'dashboard' ? 'primary' : undefined} /> },
    { id: 'users', label: t('nav-learners'), active: view === 'users', onClick: () => onView('users'), icon: <PeopleAltRoundedIcon color={view === 'users' ? 'primary' : undefined} /> },
    { id: 'leaderboard', label: t('nav-leaderboard'), active: view === 'leaderboard', onClick: () => onView('leaderboard'), icon: <EmojiEventsRoundedIcon color={view === 'leaderboard' ? 'primary' : undefined} /> },
    { id: 'verifications', label: t('nav-verification'), active: view === 'verifications', onClick: () => onView('verifications'), icon: <VerifiedUserRoundedIcon color={view === 'verifications' ? 'primary' : undefined} /> },
    { id: 'audit', label: t('nav-audit'), active: view === 'audit', onClick: () => onView('audit'), icon: <VerifiedUserRoundedIcon color={view === 'audit' ? 'primary' : undefined} /> },
    { id: 'settings', label: t('nav-settings'), active: view === 'settings', onClick: () => onView('settings'), icon: <SettingsRoundedIcon color={view === 'settings' ? 'primary' : undefined} /> },
  ]} brandSrc="/brand/logo-icon.png" brandLabel={t('common-app-name')} />;
}

export default function App({ onThemeMode }: { onThemeMode: (mode: ThemePreference) => void }) {
  const { locale, setLocale, t } = useTranslation();
  const [session, setSession] = useState<Session | null>(() => sessionStore.read()); const [profile, setProfile] = useState<UserProfile | null>(null); const [settings, setSettings] = useState<UserSettings | null>(null); const [health, setHealth] = useState<Health | null>(null); const [analytics, setAnalytics] = useState<AnalyticsOverview | null>(null); const [latestDocument, setLatestDocument] = useState<Document | null>(null); const [view, setView] = useState<View>('dashboard'); const [anchor, setAnchor] = useState<null | HTMLElement>(null); const [booting, setBooting] = useState(Boolean(session)); const [error, setError] = useState('');
  useEffect(() => {
    const handleSessionRefreshed = (event: Event) => {
      const nextSession = (event as CustomEvent<Session>).detail;
      if (nextSession) {
        setSession(nextSession);
        setError('');
      }
    };
    const handleSessionExpired = () => {
      sessionStore.clear();
      setProfile(null);
      setSettings(null);
      setAnalytics(null);
      setSession(null);
      setError('Your session has expired. Please sign in again.');
    };
    window.addEventListener('interview:admin-session-refreshed', handleSessionRefreshed);
    window.addEventListener('interview:admin-session-expired', handleSessionExpired);
    return () => {
      window.removeEventListener('interview:admin-session-refreshed', handleSessionRefreshed);
      window.removeEventListener('interview:admin-session-expired', handleSessionExpired);
    };
  }, []);
  useEffect(() => { api.health().then(setHealth).catch(() => setHealth(null)); }, []);
  useEffect(() => { if (!session) return; setBooting(true); Promise.all([api.me(session.accessToken), api.settings(session.accessToken), api.analytics(session.accessToken)]).then(([nextProfile, nextSettings, nextAnalytics]) => { setProfile(nextProfile); setSettings(nextSettings); setAnalytics(nextAnalytics); onThemeMode(nextSettings.theme); }).catch((cause) => { sessionStore.clear(); setSession(null); setError(cause instanceof Error ? cause.message : t('errors-session-expired')); }).finally(() => setBooting(false)); }, [session, onThemeMode]);
  const greeting = useMemo(() => profile?.displayName?.split(' ')[0] ?? 'there', [profile]);
  if (!session) return <LoginPage onLogin={setSession} />; if (booting || !profile || !settings) return <LoadingState label={t('common-loading-workspace')} />;
  const currentSession = session;
  async function logout() { try { await api.logout(currentSession.refreshToken); } catch { /* local sign-out still succeeds */ } sessionStore.clear(); setSession(null); }
  return <Box sx={{ minHeight: '100vh', bgcolor: 'background.default' }}><AppBar position="sticky" color="inherit" elevation={0} sx={{ borderBottom: 1, borderColor: 'divider' }}><Toolbar sx={{ gap: 2 }}><Typography variant="h6" sx={{ flexGrow: 1, fontWeight: 800 }}>{view === 'dashboard' ? t('nav-dashboard') : view === 'users' ? t('nav-learners') : view === 'leaderboard' ? t('nav-leaderboard') : view === 'verifications' ? t('nav-verification') : view === 'audit' ? t('nav-audit') : t('nav-settings')}</Typography><Select variant="standard" value={locale} onChange={(event) => setLocale(event.target.value)} inputProps={{ 'aria-label': t('language-title') }} sx={{ minWidth: 52, fontSize: 13 }}><MenuItem value="en">EN</MenuItem><MenuItem value="vi">VI</MenuItem><MenuItem value="ja">JA</MenuItem><MenuItem value="ko">KO</MenuItem><MenuItem value="zh">ZH</MenuItem></Select><Chip size="small" label={health?.status === 'ok' ? t('system-api-connected') : t('system-api-pending')} color={health?.status === 'ok' ? 'success' : 'warning'} /><Chip size="small" label={profile.displayName} sx={{ display: { xs: 'none', sm: 'inline-flex' } }} avatar={<Avatar>{profile.displayName.slice(0, 1).toUpperCase()}</Avatar>} /><Tooltip title={t('common-account-actions')}><IconButton aria-label={t('common-account-actions')} onClick={(event) => setAnchor(event.currentTarget)}><MoreVertRoundedIcon /></IconButton></Tooltip><Menu anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)}><MenuItem onClick={logout}><LogoutRoundedIcon fontSize="small" sx={{ mr: 1 }} /> {t('auth-sign-out')}</MenuItem></Menu></Toolbar></AppBar><Box sx={{ display: 'flex' }}><AdminNavigation view={view} onView={setView} /><Container maxWidth="xl" sx={{ py: { xs: 3, md: 5 } }}>{error && <Alert severity="warning" role="alert" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}{view === 'settings' ? <SettingsView token={session.accessToken} profile={profile} settings={settings} onProfile={setProfile} onSettings={setSettings} onThemeMode={onThemeMode} /> : view === 'users' ? <LearnersView token={session.accessToken} /> : view === 'leaderboard' ? <LeaderboardView token={session.accessToken} /> : view === 'verifications' ? <OrganizationVerificationView token={session.accessToken} /> : view === 'audit' ? <AuditView token={session.accessToken} /> : <><PageHeader title={`${t('dashboard-greeting')}, ${greeting}`} description={t('dashboard-description')} /><Grid container spacing={2}>{[[t('admin-dashboard-active-learners'), analytics?.activeLearners ?? '—', t('admin-dashboard-live-metric')], [t('admin-dashboard-completed-sessions'), analytics?.completedSessions ?? '—', t('admin-dashboard-live-metric')], [t('admin-dashboard-average-score'), analytics?.averageScore === null ? '—' : analytics?.averageScore ?? '—', t('admin-dashboard-evaluation-signal')], [t('admin-dashboard-documents-processed'), analytics?.documentsProcessed ?? (latestDocument?.extractionStatus === 'READY' ? 1 : '—'), t('admin-dashboard-extraction-status')]].map(([label, value, caption]) => <Grid key={label} item xs={12} sm={6} md={3}><StatCard label={String(label)} value={value} caption={caption} /></Grid>)}</Grid><AdminOverviewPanels analytics={analytics ?? { activeLearners: 0, completedSessions: 0, documentsProcessed: 0, evaluationsSucceeded: 0, averageScore: null, mediaCaptures: 0, mediaAnalyzed: 0, aiRuns: 0, aiFailures: 0, aiAverageLatencyMs: null, aiCostMicros: 0 }} /><UploadCard token={session.accessToken} onDocument={setLatestDocument} /><AiTelemetryCard token={session.accessToken} /></>}</Container></Box></Box>;
}
