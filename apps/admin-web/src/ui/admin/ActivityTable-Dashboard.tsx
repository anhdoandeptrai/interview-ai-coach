import { useTranslation } from '../../i18n';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Avatar, Box, Button, Card, CardContent, Chip, MenuItem, Select, Stack, Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material';
import { AssessmentOutlined, DownloadOutlined, MemoryOutlined, PeopleAltOutlined, ShieldOutlined } from '@mui/icons-material';
import type { AdminLearner, AnalyticsActivityPoint, AnalyticsOverview } from '@interview/contracts';
import { useWorkspaceRefreshListener, WorkspaceKpi, WorkspaceLoading, workspaceTokens } from '@interview/design-system';
import { api } from '../../infrastructure/apiClient';

const { primary, border, ink, primaryTint, success, successSoft, warning, warningSoft } = workspaceTokens;

export function ActivityTable({ rows }: { rows: AdminLearner[] }) {
  const { t, locale } = useTranslation();

  if (!rows.length) return <Typography color="text.secondary" sx={{ py: 3 }}>{t('web-ui-017')}</Typography>;
  return <Table size="small"><TableHead><TableRow><TableCell>{t('web-ui-002')}</TableCell><TableCell>{t('web-ui-018')}</TableCell><TableCell>{t('web-ui-019')}</TableCell><TableCell>{t('web-ui-020')}</TableCell><TableCell align="right">{t('web-ui-021')}</TableCell></TableRow></TableHead><TableBody>{rows.map((row) => <TableRow key={row.id} hover><TableCell><Stack direction="row" spacing={1.2} alignItems="center"><Avatar sx={{ width: 31, height: 31, bgcolor: primaryTint, color: primary, fontSize: 13 }}>{row.displayName.slice(0, 1)}</Avatar><Box sx={{ minWidth: 0 }}><Typography fontWeight={700} fontSize={13} noWrap>{row.displayName}</Typography><Typography variant="caption" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>{row.email}</Typography></Box></Stack></TableCell><TableCell>{row.completedSessions}/{row.sessions}</TableCell><TableCell sx={{ fontWeight: 750 }}>{row.averageScore == null ? '—' : row.averageScore.toFixed(1)}</TableCell><TableCell><Chip size="small" label={row.mediaReadiness === 'READY' ? t('web-extra-ui-001') : row.mediaReadiness === 'PENDING' ? t('web-ui-061') : t('web-ui-060')} color={row.mediaReadiness === 'READY' ? 'success' : row.mediaReadiness === 'PENDING' ? 'warning' : 'default'} sx={{ fontWeight: 700, ...(row.mediaReadiness === 'READY' ? { bgcolor: successSoft, color: success } : row.mediaReadiness === 'PENDING' ? { bgcolor: warningSoft, color: warning } : {}) }} /></TableCell><TableCell align="right">{new Date(row.lastActiveAt).toLocaleDateString(locale)}</TableCell></TableRow>)}</TableBody></Table>;
}

function ActivityChart({ points }: { points: AnalyticsActivityPoint[] }) {
  const max = Math.max(...points.map((point) => point.completedSessions), 1);
  const values = points.length ? points : [{ date: new Date().toISOString().slice(0, 10), completedSessions: 0, evaluationsSucceeded: 0, averageScore: null }];
  const coordinates = values.map((point, index) => `${(index * 600) / Math.max(values.length - 1, 1)},${230 - (point.completedSessions / max) * 190}`).join(' ');
  return <Box sx={{ height: 230, mt: 2 }}><svg viewBox="0 0 600 230" width="100%" height="100%" preserveAspectRatio="none"><polyline points={coordinates} fill="none" stroke={workspaceTokens.primary} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg></Box>;
}

export function Dashboard({ token }: { token: string }) {
  const { t } = useTranslation();

  const [analytics, setAnalytics] = useState<AnalyticsOverview | null>(null);
  const [activity, setActivity] = useState<AnalyticsActivityPoint[]>([]);
  const [learners, setLearners] = useState<AdminLearner[]>([]);
  const [days, setDays] = useState(30);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);

  const load = useCallback((showLoading = false) => {
    if (showLoading) setBusy(true);
    setError('');
    Promise.all([api.analytics(token), api.activity(token, days), api.learners(token)])
      .then(([overview, points, rows]) => { setAnalytics(overview); setActivity(points); setLearners(rows); })
      .catch((cause) => setError(cause instanceof Error ? cause.message : t('admin-dashboard-load-error')))
      .finally(() => setBusy(false));
  }, [days, t, token]);

  useEffect(() => { load(true); }, [load]);
  useWorkspaceRefreshListener(load);

  async function exportReport() {
    setExporting(true);
    try {
      const blob = await api.exportOverview(token, days);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `interview-ai-overview-${days}d.csv`;
      link.click();
      URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  }

  if (busy) return <WorkspaceLoading />;
  if (error) return <Alert severity="error">{error}</Alert>;
  const percent = Math.min(100, Math.round(((analytics?.coachingReady ?? 0) / Math.max(analytics?.coachingSessions ?? 1, 1)) * 100));
  const lastActivity = activity.length ? activity[activity.length - 1] : undefined;
  return <Stack spacing={2.5}><Stack direction={{ xs: 'column', xl: 'row' }} justifyContent="space-between" gap={1}><Box><Typography variant="h4" fontWeight={850}>{t('web-ui-022')}</Typography><Typography color="text.secondary" sx={{ mt: .6 }}>{t('web-ui-023')}</Typography></Box><Button variant="outlined" onClick={exportReport} disabled={exporting} startIcon={<DownloadOutlined />} sx={{ alignSelf: { xl: 'center' }, borderColor: border, color: ink }}>{exporting ? t('web-extra-ui-002') : t('web-extra-ui-003')}</Button></Stack><Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', xl: 'repeat(4, minmax(0, 1fr))' }, gap: 1.8, minWidth: 0 }}><WorkspaceKpi icon={<PeopleAltOutlined />} label={t('web-ui-024')} value={analytics?.activeLearners ?? 0} trend={t('admin-trend-live-data')} color={primaryTint} /><WorkspaceKpi icon={<AssessmentOutlined />} label={t('web-ui-025')} value={analytics?.completedSessions ?? 0} trend={t('admin-trend-live-data')} color="#E0F2FE" /><WorkspaceKpi icon={<ShieldOutlined />} label={t('web-ui-026')} value={analytics?.evaluationsSucceeded ?? 0} trend={t('admin-trend-worker-data')} color={successSoft} /><WorkspaceKpi icon={<MemoryOutlined />} label={t('web-ui-027')} value={`${percent}%`} trend={t('admin-trend-excludes-raw-media')} color={warningSoft} /></Box><Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 1.65fr) minmax(280px, 1fr)' }, gap: 2, minWidth: 0 }}><Card sx={{ border: '1px solid ' + border, boxShadow: 'none', borderRadius: 2, minWidth: 0 }}><CardContent sx={{ p: 2.6 }}><Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'center' }} gap={1}><Box sx={{ minWidth: 0 }}><Typography fontWeight={800}>{t('web-ui-028')}</Typography><Typography variant="body2" color="text.secondary">{t('web-ui-029')}</Typography></Box><Select size="small" value={days} onChange={(event) => setDays(Number(event.target.value))} sx={{ minWidth: 105, alignSelf: { xs: 'flex-end', sm: 'auto' }, fontSize: 13 }}><MenuItem value={7}>{t('admin-date-range-7d')}</MenuItem><MenuItem value={30}>{t('admin-date-range-30d')}</MenuItem><MenuItem value={90}>{t('admin-date-range-90d')}</MenuItem></Select></Stack><ActivityChart points={activity} /><Stack direction="row" justifyContent="space-between"><Typography variant="caption" color="text.secondary">{activity[0]?.date ?? '—'}</Typography><Typography variant="caption" color="text.secondary">{lastActivity?.date ?? '—'}</Typography></Stack></CardContent></Card><Card sx={{ border: '1px solid ' + border, boxShadow: 'none', borderRadius: 2, minWidth: 0 }}><CardContent sx={{ p: 2.6 }}><Typography fontWeight={800}>{t('web-ui-033')}</Typography><Typography variant="body2" color="text.secondary">{t('web-ui-034')}</Typography><Box sx={{ display: 'grid', placeItems: 'center', my: 2.8 }}><Box sx={{ width: 160, height: 160, borderRadius: '50%', background: `conic-gradient(${primary} ${percent * 3.6}deg, ${primaryTint} 0deg)`, display: 'grid', placeItems: 'center' }}><Box sx={{ width: 116, height: 116, borderRadius: '50%', bgcolor: '#fff', display: 'grid', placeItems: 'center' }}><Typography sx={{ fontWeight: 850, fontSize: 25 }}>{percent}%</Typography></Box></Box></Box><Stack spacing={1}><Stack direction="row" justifyContent="space-between"><Typography variant="body2">{t('web-ui-035')}</Typography><Typography fontWeight={750}>{analytics?.coachingReady ?? 0}</Typography></Stack><Stack direction="row" justifyContent="space-between"><Typography variant="body2">{t('web-ui-036')}</Typography><Typography fontWeight={750}>{Math.max(0, (analytics?.coachingSessions ?? 0) - (analytics?.coachingReady ?? 0))}</Typography></Stack></Stack></CardContent></Card></Box><Card sx={{ border: '1px solid ' + border, boxShadow: 'none', borderRadius: 2 }}><CardContent sx={{ p: 2.6 }}><Typography fontWeight={800}>{t('web-ui-037')}</Typography><Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>{t('web-ui-038')}</Typography><ActivityTable rows={learners.slice(0, 5)} /></CardContent></Card></Stack>;
}
