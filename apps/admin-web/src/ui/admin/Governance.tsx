import { useTranslation } from '../../i18n';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Box, Button, Card, CardContent, Chip, Stack, Typography } from '@mui/material';
import { DownloadOutlined, MemoryOutlined } from '@mui/icons-material';
import type { AnalyticsOverview } from '@interview/contracts';
import { useWorkspaceRefreshListener, WorkspaceKpi, WorkspaceLoading, workspaceTokens } from '@interview/design-system';
import { api } from '../../infrastructure/apiClient';

const { primary, border } = workspaceTokens;

export function Governance({ token }: { token: string }) {
  const { t } = useTranslation();

  const [analytics, setAnalytics] = useState<AnalyticsOverview | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const load = useCallback(() => {
    api.analytics(token).then(setAnalytics)
      .catch((cause) => setError(cause instanceof Error ? cause.message : t('admin-ai-load-error')));
  }, [t, token]);
  useEffect(() => { load(); }, [load]);
  useWorkspaceRefreshListener(load);

  async function download(kind: 'research' | 'labels') {
    setBusy(true); setError(''); setMessage('');
    try {
      const blob = kind === 'research' ? await api.exportResearchDataset(token) : await api.exportMediaLabelQueue(token);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = kind === 'research' ? 'interview-ai-research-v1.ndjson' : 'interview-ai-media-label-queue.ndjson';
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMessage(kind === 'research' ? t('admin-research-exported') : t('admin-media-exported'));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t('admin-data-export-error'));
    } finally { setBusy(false); }
  }

  if (!analytics && !error) return <WorkspaceLoading />;
  const cost = analytics?.aiCostMicros == null ? t('admin-cost-unknown') : `${(analytics.aiCostMicros / 1_000_000).toFixed(4)} USD`;

  return <Stack spacing={2.5}>
    <Box><Typography variant="h4" fontWeight={850}>{t('web-ui-039')}</Typography><Typography color="text.secondary" sx={{ mt: .6 }}>{t('web-ui-040')}</Typography></Box>
    {error && <Alert severity="error">{error}</Alert>}{message && <Alert severity="success">{message}</Alert>}
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', xl: 'repeat(4, 1fr)' }, gap: 1.8 }}>
      <WorkspaceKpi icon={<MemoryOutlined />} label={t('web-ui-041')} value={analytics?.aiRuns ?? 0} trend={t('admin-governance-recorded-runs')} color="#DBEAFE" />
      <WorkspaceKpi icon={<MemoryOutlined />} label={t('web-ui-042')} value={analytics?.aiFailures ?? 0} trend={t('admin-governance-failed-runs')} color="#FFF0D9" />
      <WorkspaceKpi icon={<MemoryOutlined />} label={t('web-ui-043')} value={analytics?.aiAverageLatencyMs == null ? '—' : `${analytics.aiAverageLatencyMs} ms`} trend={t('admin-governance-worker-telemetry')} color="#E0F2FE" />
      <WorkspaceKpi icon={<MemoryOutlined />} label={t('web-ui-044')} value={cost} trend={t('admin-governance-hide-unknown-cost')} color="#E3F5EE" />
    </Box>
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2 }}>
      <Card sx={{ border: '1px solid ' + border, boxShadow: 'none' }}><CardContent>
        <Stack direction="row" justifyContent="space-between" alignItems="center"><Typography fontWeight={850}>{t('web-ui-045')}</Typography><Chip size="small" label={t('admin-research-example-count', { count: analytics?.researchExamples ?? 0 })} sx={{ bgcolor: '#E4F6ED', fontWeight: 750 }} /></Stack>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>{t('web-ui-046')}</Typography>
        <Button onClick={() => void download('research')} disabled={busy} fullWidth variant="outlined" startIcon={<DownloadOutlined />} sx={{ mt: 2, color: primary }}>{t('web-ui-047')}</Button>
      </CardContent></Card>
      <Card sx={{ border: '1px solid ' + border, boxShadow: 'none' }}><CardContent>
        <Stack direction="row" justifyContent="space-between" alignItems="center"><Typography fontWeight={850}>{t('web-ui-048')}</Typography><Chip size="small" label={t('admin-media-queue-count', { count: analytics?.mediaLabelQueueSize ?? 0 })} sx={{ bgcolor: '#E4F6ED', fontWeight: 750 }} /></Stack>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>{t('web-ui-049')}</Typography>
        <Button onClick={() => void download('labels')} disabled={busy} fullWidth variant="contained" startIcon={<DownloadOutlined />} sx={{ mt: 2, bgcolor: primary }}>{t('web-ui-050')}</Button>
      </CardContent></Card>
    </Box>
    <Card sx={{ border: '1px solid ' + border, boxShadow: 'none' }}><CardContent>
      <Typography fontWeight={850}>{t('web-ui-051')}</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mt: .8 }}>{t('web-ui-052')}</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mt: .8 }}>{t('web-ui-053')}</Typography>
    </CardContent></Card>
  </Stack>;
}
