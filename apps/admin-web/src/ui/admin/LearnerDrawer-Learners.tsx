import { useTranslation } from '../../i18n';
import { useCallback, useEffect, useState } from 'react';
import { Avatar, Box, Button, Card, CardContent, Chip, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, InputAdornment, MenuItem, Select, Stack, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography } from '@mui/material';
import { Close, DownloadOutlined, FilterListOutlined, Search } from '@mui/icons-material';
import type { AdminLearner, LeaderboardEntry } from '@interview/contracts';
import { useWorkspaceRefreshListener, WorkspaceLoading, workspaceTokens } from '@interview/design-system';
import { api } from '../../infrastructure/apiClient';

const { primary, border, ink, primaryTint, primarySoft } = workspaceTokens;
type LearnerRow = AdminLearner | LeaderboardEntry;

export function LearnerDialog({ learner, onClose }: { learner: LearnerRow | null; onClose: () => void }) {
  const { t } = useTranslation();

  const coachingStatus = learner?.coachingStatus ?? learner?.mediaReadiness ?? 'PENDING';
  return <Dialog open={Boolean(learner)} onClose={onClose} fullWidth maxWidth="sm" scroll="paper" sx={{ '& .MuiDialog-paper': { borderRadius: { xs: 2, sm: 3 }, mx: { xs: 1, sm: 2 } } }}>
    <DialogTitle sx={{ p: { xs: 2, sm: 2.5 } }}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1}>
        <Typography variant="h6" fontWeight={850}>{t('web-ui-054')}</Typography>
        <IconButton aria-label={t('web-ui-155')} onClick={onClose} size="small"><Close /></IconButton>
      </Stack>
    </DialogTitle>
    <DialogContent dividers sx={{ p: { xs: 2, sm: 2.5 } }}>
      {learner && <Stack spacing={2.2}>
        <Stack direction="row" spacing={1.5} alignItems="center" sx={{ minWidth: 0 }}>
          <Avatar sx={{ width: 68, height: 68, bgcolor: primaryTint, color: primary, fontSize: 25, flexShrink: 0 }}>{learner.displayName.slice(0, 1)}</Avatar>
          <Box sx={{ minWidth: 0 }}>
            <Typography fontWeight={850} fontSize={19} sx={{ overflowWrap: 'anywhere' }}>{learner.displayName}</Typography>
            <Typography color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>{learner.email}</Typography>
            <Chip size="small" label={'#' + ('rank' in learner ? learner.rank : '—')} sx={{ mt: .8, bgcolor: primarySoft, color: primary }} />
          </Box>
        </Stack>
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1 }}>
          <Card variant="outlined"><CardContent><Typography variant="caption">{t('web-ui-055')}</Typography><Typography fontWeight={850} fontSize={22}>{learner.averageScore?.toFixed(1) ?? '—'}</Typography></CardContent></Card>
          <Card variant="outlined"><CardContent><Typography variant="caption">{t('web-ui-056')}</Typography><Typography fontWeight={850} fontSize={22}>{learner.completedSessions}</Typography></CardContent></Card>
        </Box>
        <Card variant="outlined"><CardContent><Typography fontWeight={700}>{t('web-ui-020')}</Typography><Typography color="text.secondary" sx={{ mt: .6 }}>{coachingStatus === 'READY' ? t('web-extra-ui-001') : coachingStatus === 'PENDING' ? t('web-ui-061') : t('web-ui-060')}</Typography></CardContent></Card>
      </Stack>}
    </DialogContent>
    <DialogActions sx={{ p: { xs: 2, sm: 2.5 } }}><Button onClick={onClose}>{t('web-ui-087')}</Button></DialogActions>
  </Dialog>;
}

export const LearnerDrawer = LearnerDialog;

export function Learners({ token, leaderboard = false }: { token: string; leaderboard?: boolean }) {
  const { t } = useTranslation();

  const [rows, setRows] = useState<LearnerRow[]>([]);
  const [query, setQuery] = useState('');
  const [readiness, setReadiness] = useState('');
  const [selected, setSelected] = useState<LearnerRow | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const load = useCallback(() => {
    setError('');
    (leaderboard ? api.leaderboard(token) : api.learners(token, query)).then((items) => {
      setRows(items);
      setSelected((current) => current ? items.find((item) => item.id === current.id) ?? current : null);
    }).catch((cause) => setError(cause instanceof Error ? cause.message : t('admin-learners-load-error'))).finally(() => setBusy(false));
  }, [leaderboard, query, t, token]);
  useEffect(() => { setBusy(true); load(); }, [load]);
  useWorkspaceRefreshListener(load);
  const filtered = leaderboard ? rows : rows.filter((row) => !readiness || row.coachingStatus === readiness || row.mediaReadiness === readiness);
  async function exportRows() { try { const blob = await api.exportLearners(token, query); const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = 'interview-ai-learners.csv'; link.click(); URL.revokeObjectURL(url); } catch (cause) { setError(cause instanceof Error ? cause.message : t('admin-learners-export-error')); } }
  return <Stack spacing={2.5}><Box><Typography variant="h4" fontWeight={850}>{leaderboard ? t('web-ui-003') : t('web-ui-002')}</Typography><Typography color="text.secondary" sx={{ mt: .6 }}>{leaderboard ? t('web-extra-ui-007') : t('web-extra-ui-008')}</Typography></Box><Card sx={{ border: '1px solid ' + border, boxShadow: 'none' }}><CardContent sx={{ p: 2 }}><Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))', xl: leaderboard ? 'minmax(240px, 1fr) auto' : 'minmax(240px, 1.1fr) minmax(180px, .9fr) auto auto' }, gap: 1.2, alignItems: 'center' }}><TextField size="small" placeholder={t('web-ui-057')} value={query} onChange={(event) => setQuery(event.target.value)} InputProps={{ startAdornment: <InputAdornment position="start"><Search fontSize="small" /></InputAdornment> }} sx={{ minWidth: 0, width: '100%' }} />{!leaderboard && <Select size="small" value={readiness} displayEmpty onChange={(event) => setReadiness(event.target.value)} sx={{ minWidth: 0, width: '100%' }}><MenuItem value="">{t('web-ui-058')}</MenuItem><MenuItem value="READY">{t('web-ui-059')}</MenuItem><MenuItem value="INSUFFICIENT_DATA">{t('web-ui-060')}</MenuItem><MenuItem value="PENDING">{t('web-ui-061')}</MenuItem></Select>}<Button variant="outlined" startIcon={<FilterListOutlined />} onClick={() => { setQuery(''); setReadiness(''); }} sx={{ borderColor: border, color: ink, width: { xs: '100%', xl: 'auto' } }}>{t('web-ui-062')}</Button>{!leaderboard && <Button variant="contained" onClick={() => void exportRows()} startIcon={<DownloadOutlined />} sx={{ bgcolor: primary, width: { xs: '100%', xl: 'auto' } }}>{t('web-ui-063')}</Button>}</Box></CardContent></Card><Card sx={{ border: '1px solid ' + border, boxShadow: 'none', overflow: 'auto' }}>{busy ? <WorkspaceLoading /> : error ? <Typography color="error" sx={{ p: 3 }}>{error}</Typography> : <Table size="small"><TableHead><TableRow><TableCell>{leaderboard ? t('web-extra-ui-009') : t('web-ui-002')}</TableCell>{leaderboard && <TableCell>{t('web-ui-002')}</TableCell>}<TableCell>{t('web-ui-064')}</TableCell><TableCell>{t('web-ui-055')}</TableCell><TableCell>{t('web-ui-065')}</TableCell><TableCell>{t('web-ui-066')}</TableCell></TableRow></TableHead><TableBody>{filtered.map((row) => { const rank = 'rank' in row ? row.rank : 0; const status = row.coachingStatus; return <TableRow key={row.id} hover onClick={() => setSelected(row)} sx={{ cursor: 'pointer' }}>{leaderboard && <TableCell><Typography fontWeight={850} color={rank > 0 && rank <= 3 ? primary : ink}>#{rank}</Typography></TableCell>}<TableCell>{!leaderboard && <Stack direction="row" spacing={1.2} alignItems="center"><Avatar sx={{ width: 30, height: 30, bgcolor: primaryTint, color: primary }}>{row.displayName.slice(0, 1)}</Avatar><Box sx={{ minWidth: 0 }}><Typography fontWeight={700} noWrap>{row.displayName}</Typography><Typography variant="caption" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>{row.email}</Typography></Box></Stack>}{leaderboard && <Typography fontWeight={700}>{row.displayName}</Typography>}</TableCell><TableCell>{row.completedSessions}/{row.sessions}</TableCell><TableCell>{row.averageScore?.toFixed(1) ?? '—'}</TableCell><TableCell>{row.bestScore?.toFixed(1) ?? '—'}</TableCell><TableCell><Chip size="small" label={status === 'READY' ? t('web-extra-ui-001') : status === 'PENDING' ? t('web-ui-061') : t('web-ui-060')} color={status === 'READY' ? 'success' : status === 'PENDING' ? 'warning' : 'default'} sx={{ fontWeight: 700 }} /></TableCell></TableRow>; })}{!filtered.length && <TableRow><TableCell colSpan={6}><Typography color="text.secondary" sx={{ py: 3, textAlign: 'center' }}>{t('web-ui-067')}</Typography></TableCell></TableRow>}</TableBody></Table>}</Card><LearnerDialog learner={selected} onClose={() => setSelected(null)} /></Stack>;
}
