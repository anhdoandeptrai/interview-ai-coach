import { useTranslation } from '../../i18n';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Box, Button, Card, CardContent, MenuItem, Select, Stack, Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material';
import { AssessmentOutlined, CheckCircleOutlineOutlined, DownloadOutlined, PeopleAltOutlined, StarBorderOutlined } from '@mui/icons-material';
import type { AnalyticsActivityPoint, AnalyticsOverview, AuditLog } from '@interview/contracts';
import { api } from '../../infrastructure/apiClient';
import { useWorkspaceRefreshListener, WorkspaceKpi, WorkspaceLoading, workspaceTokens } from '@interview/design-system';

const { border, primary } = workspaceTokens;

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function Reports({ token }: { token: string }) {
  const { t, locale } = useTranslation();
  
  const [days, setDays] = useState(30);
  const [overview, setOverview] = useState<AnalyticsOverview | null>(null);
  const [activity, setActivity] = useState<AnalyticsActivityPoint[]>([]);
  const [audit, setAudit] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const load = useCallback(() => {
    setError('');
    Promise.all([api.analytics(token), api.activity(token, days), api.audit(token)])
      .then(([summary, points, logs]) => {
        setOverview(summary);
        setActivity(points);
        setAudit(logs);
      })
      .catch((cause) => setError(cause instanceof Error ? cause.message : t('admin-reports-load-error')))
      .finally(() => setLoading(false));
  }, [days, t, token]);

  useEffect(() => { setLoading(true); load(); }, [load]);
  useWorkspaceRefreshListener(load);

  async function exportFile(kind: 'overview' | 'learners' | 'audit') {
    setBusy(kind);
    setError('');
    try {
      const blob = kind === 'overview' ? await api.exportOverview(token, days)
        : kind === 'learners' ? await api.exportLearners(token)
          : await api.exportAudit(token);
      download(blob, kind === 'overview' ? 'interview-ai-overview.csv' : kind === 'learners' ? 'interview-ai-learners.csv' : 'interview-ai-audit.csv');
      setMessage(t('common-report-downloaded'));
    } catch (cause) { setError(cause instanceof Error ? cause.message : t('admin-report-export-error')); }
    finally { setBusy(''); }
  }

  if (loading) return <WorkspaceLoading />;
  if (error && !overview) return <Alert severity="error">{error}</Alert>;
  return <Stack spacing={2.5}>
    <Stack direction={{ xs: 'column', xl: 'row' }} justifyContent="space-between" alignItems={{ xl: 'center' }} gap={1}>
      <Box><Typography variant="h4" fontWeight={850}>{t('web-ui-097')}</Typography><Typography color="text.secondary" sx={{ mt: .6 }}>{t('web-ui-098')}</Typography></Box>
      <Select size="small" value={days} onChange={(event) => setDays(Number(event.target.value))} sx={{ minWidth: 140, alignSelf: { md: 'center' } }}>
        <MenuItem value={7}>{t('admin-date-range-7d')}</MenuItem><MenuItem value={30}>{t('admin-date-range-30d')}</MenuItem><MenuItem value={90}>{t('admin-date-range-90d')}</MenuItem>
      </Select>
    </Stack>
    {error && <Alert severity="error">{error}</Alert>}
    {message && <Alert severity="success">{message}</Alert>}
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', xl: 'repeat(4, 1fr)' }, gap: 1.8 }}>
      <WorkspaceKpi icon={<PeopleAltOutlined />} label={t('web-ui-002')} value={overview?.activeLearners ?? 0} trend={t('admin-report-learner-accounts')} color="#DBEAFE" />
      <WorkspaceKpi icon={<CheckCircleOutlineOutlined />} label={t('web-ui-056')} value={overview?.completedSessions ?? 0} trend={t('admin-report-whole-system')} color="#E0F2FE" />
      <WorkspaceKpi icon={<AssessmentOutlined />} label={t('web-ui-026')} value={overview?.evaluationsSucceeded ?? 0} trend={t('admin-report-worker-results')} color="#E3F5EE" />
      <WorkspaceKpi icon={<StarBorderOutlined />} label={t('web-ui-019')} value={overview?.averageScore == null ? '—' : overview.averageScore.toFixed(1)} trend={t('admin-report-current-score-scale')} color="#FFF0D9" />
    </Box>
    <Card sx={{ border: '1px solid ' + border, boxShadow: 'none' }}><CardContent>
      <Stack direction={{ xs: 'column', xl: 'row' }} justifyContent="space-between" gap={1.5} alignItems={{ xl: 'center' }}>
        <Box><Typography fontWeight={850}>{t('web-ui-063')}</Typography><Typography variant="body2" color="text.secondary">{t('web-ui-099')}</Typography></Box>
        <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" justifyContent={{ xs: 'flex-start', sm: 'flex-end' }} sx={{ minWidth: 0 }}>
          <Button size="small" disabled={Boolean(busy)} onClick={() => void exportFile('overview')} startIcon={<DownloadOutlined />} sx={{ color: primary }}>{busy === 'overview' ? t('web-extra-ui-002') : t('web-extra-ui-020')}</Button>
          <Button size="small" disabled={Boolean(busy)} onClick={() => void exportFile('learners')} startIcon={<DownloadOutlined />} sx={{ color: primary }}>{busy === 'learners' ? t('web-extra-ui-002') : t('web-ui-002')}</Button>
          <Button size="small" disabled={Boolean(busy)} onClick={() => void exportFile('audit')} startIcon={<DownloadOutlined />} sx={{ color: primary }}>{busy === 'audit' ? t('web-extra-ui-002') : t('web-extra-ui-021')}</Button>
        </Stack>
      </Stack>
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>{t('web-ui-100')} {days} {t('web-ui-101')}</Typography>
    </CardContent></Card>
    <Card sx={{ border: '1px solid ' + border, boxShadow: 'none', overflow: 'auto' }}><CardContent>
      <Typography fontWeight={850}>{t('web-ui-102')}</Typography>
      <Table size="small" sx={{ mt: 1 }}>
        <TableHead><TableRow><TableCell>{t('web-ui-103')}</TableCell><TableCell>{t('web-ui-056')}</TableCell><TableCell>{t('web-ui-026')}</TableCell><TableCell>{t('web-ui-019')}</TableCell></TableRow></TableHead>
        <TableBody>{activity.map((point) => <TableRow key={point.date}><TableCell>{new Date(point.date + 'T00:00:00').toLocaleDateString(locale)}</TableCell><TableCell>{point.completedSessions}</TableCell><TableCell>{point.evaluationsSucceeded}</TableCell><TableCell>{point.averageScore == null ? '—' : point.averageScore.toFixed(1)}</TableCell></TableRow>)}
          {!activity.length && <TableRow><TableCell colSpan={4}><Typography color="text.secondary" sx={{ py: 2 }}>{t('web-ui-104')}</Typography></TableCell></TableRow>}
        </TableBody>
      </Table>
    </CardContent></Card>
    <Card sx={{ border: '1px solid ' + border, boxShadow: 'none', overflow: 'auto' }}><CardContent>
      <Typography fontWeight={850}>{t('web-ui-105')}</Typography>
      <Table size="small" sx={{ mt: 1 }}>
        <TableHead><TableRow><TableCell>{t('web-ui-106')}</TableCell><TableCell>{t('web-ui-107')}</TableCell><TableCell>{t('web-ui-079')}</TableCell><TableCell>{t('web-ui-108')}</TableCell><TableCell>{t('web-ui-109')}</TableCell></TableRow></TableHead>
        <TableBody>{audit.slice(0, 50).map((entry) => <TableRow key={entry.id}><TableCell>{new Date(entry.createdAt).toLocaleString(locale)}</TableCell><TableCell>{entry.actor?.displayName ?? entry.actor?.email ?? t('web-extra-ui-022')}</TableCell><TableCell>{entry.action}</TableCell><TableCell>{entry.target ?? '—'}</TableCell><TableCell>{entry.result ?? '—'}</TableCell></TableRow>)}
          {!audit.length && <TableRow><TableCell colSpan={5}><Typography color="text.secondary" sx={{ py: 2 }}>{t('web-ui-110')}</Typography></TableCell></TableRow>}
        </TableBody>
      </Table>
    </CardContent></Card>
  </Stack>;
}
