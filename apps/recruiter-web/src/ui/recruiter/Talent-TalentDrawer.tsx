import { useTranslation } from '../../i18n';
import { useEffect, useMemo, useState } from 'react';
import { Alert, Avatar, Box, Button, Card, CardContent, Chip, Dialog, DialogActions, DialogContent, DialogTitle, Divider, IconButton, InputAdornment, LinearProgress, MenuItem, Paper, Select, Stack, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography } from '@mui/material';
import { Close, FilterListOutlined, Search } from '@mui/icons-material';
import type { Opportunity, RecruiterApplication } from '@interview/contracts';
import { api } from '../../infrastructure/apiClient';
import { useWorkspaceRefreshListener, workspaceTokens } from '@interview/design-system';

const { primary, border, ink, primarySoft, primaryTint, success, warning } = workspaceTokens;

export function Talent({ token, onOpenConversation }: { token: string; onOpenConversation: (conversationId: string) => void }) {
  const { t } = useTranslation();

  const [opps, setOpps] = useState<Opportunity[]>([]);
  const [job, setJob] = useState('');
  const [apps, setApps] = useState<RecruiterApplication[]>([]);
  const [selected, setSelected] = useState<RecruiterApplication | null>(null);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const applyRows = (items: RecruiterApplication[]) => {
    setApps(items);
    setSelected((current) => current ? items.find((item) => item.id === current.id) ?? current : null);
  };

  useEffect(() => {
    api.opportunities(token).then((items) => { setOpps(items); if (items[0]) setJob(items[0].id); }).catch(() => setOpps([]));
  }, [token]);
  useEffect(() => {
    if (job) api.applications(token, job).then(applyRows).catch(() => applyRows([]));
  }, [token, job]);
  const refreshFromServer = () => {
    void api.opportunities(token).then((items) => {
      setOpps(items);
      if (job && items.some((item) => item.id === job)) {
        return api.applications(token, job).then(applyRows);
      }
      if (!job && items[0]) {
        setJob(items[0].id);
        return api.applications(token, items[0].id).then(applyRows);
      }
      if (!items.length) setApps([]);
      return undefined;
    }).catch(() => undefined);
  };
  useWorkspaceRefreshListener(refreshFromServer);
  const filtered = useMemo(() => apps.filter((app) =>
    (!query.trim() || `${app.learner.displayName} ${app.learner.email ?? ''}`.toLowerCase().includes(query.trim().toLowerCase())) &&
    (!status || app.status === status)), [apps, query, status]);

  return <Stack spacing={2.5}>
    <Box><Typography variant="h4" fontWeight={850}>{t('web-ui-077')}</Typography><Typography color="text.secondary" sx={{ mt: .6 }}>{t('web-ui-188')}</Typography></Box>
    <Card sx={{ border: '1px solid ' + border, boxShadow: 'none' }}><CardContent sx={{ p: 2 }}>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))', xl: 'minmax(210px, 1fr) minmax(220px, 1.2fr) minmax(140px, .7fr) auto' }, gap: 1.2, alignItems: 'center' }}>
        <Select size="small" value={job} onChange={(event) => setJob(event.target.value)} sx={{ minWidth: 0, width: '100%' }}>
          <MenuItem value="">{t('web-ui-189')}</MenuItem>{opps.map((item) => <MenuItem key={item.id} value={item.id}>{item.title}</MenuItem>)}
        </Select>
        <TextField size="small" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('web-ui-190')} InputProps={{ startAdornment: <InputAdornment position="start"><Search fontSize="small" /></InputAdornment> }} sx={{ minWidth: 0, width: '100%' }} />
        <Select size="small" value={status} displayEmpty onChange={(event) => setStatus(event.target.value)} sx={{ minWidth: 0, width: '100%' }}>
          <MenuItem value="">{t('web-ui-071')}</MenuItem><MenuItem value="APPLIED">{t('web-ui-191')}</MenuItem><MenuItem value="SHORTLISTED">{t('recruiter-shortlisted')}</MenuItem><MenuItem value="REJECTED">{t('web-ui-192')}</MenuItem>
        </Select>
        <Button variant="outlined" startIcon={<FilterListOutlined />} onClick={() => { setQuery(''); setStatus(''); }} sx={{ borderColor: border, color: ink, width: { xs: '100%', xl: 'auto' }, whiteSpace: 'nowrap' }}>{t('web-ui-062')}</Button>
      </Box>
    </CardContent></Card>
    <Card sx={{ border: '1px solid ' + border, boxShadow: 'none', minWidth: 0, overflowX: 'auto' }}><Table size="small">
      <TableHead><TableRow><TableCell>{t('web-ui-077')}</TableCell><TableCell>{t('web-ui-193')}</TableCell><TableCell>{t('web-ui-194')}</TableCell><TableCell>{t('web-ui-195')}</TableCell><TableCell>{t('web-ui-078')}</TableCell></TableRow></TableHead>
      <TableBody>
        {filtered.map((app) => <TableRow key={app.id} hover onClick={() => setSelected(app)} sx={{ cursor: 'pointer' }}>
          <TableCell><Stack direction="row" spacing={1.2} alignItems="center"><Avatar sx={{ bgcolor: primaryTint, color: primary }}>{app.learner.displayName.slice(0, 1)}</Avatar><Box sx={{ minWidth: 0 }}><Typography fontWeight={750} noWrap>{app.learner.displayName}</Typography><Typography variant="caption" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>{app.learner.email ?? t('web-extra-ui-041')}</Typography></Box></Stack></TableCell>
          <TableCell><Typography fontWeight={850} color={app.compatibilityScore != null && app.compatibilityScore >= app.matchThreshold ? success : warning}>{app.compatibilityScore?.toFixed(0) ?? '—'}%</Typography></TableCell>
          <TableCell>{app.readinessScore?.toFixed(0) ?? '—'}</TableCell><TableCell>{app.practiceSummary.averageScore?.toFixed(1) ?? '—'}</TableCell><TableCell><Chip size="small" label={app.status === 'APPLIED' ? t('web-ui-191') : app.status === 'SHORTLISTED' ? t('recruiter-shortlisted') : app.status === 'REJECTED' ? t('web-ui-192') : t('web-extra-ui-048')} color={app.status === 'SHORTLISTED' ? 'success' : app.status === 'REJECTED' ? 'error' : app.status === 'APPLIED' ? 'info' : 'default'} /></TableCell>
        </TableRow>)}
        {!filtered.length && <TableRow><TableCell colSpan={5}><Typography color="text.secondary" sx={{ py: 4, textAlign: 'center' }}>{t('recruiter-no-matching-candidates')}</Typography></TableCell></TableRow>}
      </TableBody>
    </Table></Card>
    <TalentDialog token={token} application={selected} onClose={() => setSelected(null)} onOpenConversation={onOpenConversation} onUpdated={(updated) => { setApps((current) => current.map((item) => item.id === updated.id ? updated : item)); setSelected(updated); }} />
  </Stack>;
}

export function TalentDialog({ token, application, onClose, onUpdated, onOpenConversation }: { token: string; application: RecruiterApplication | null; onClose: () => void; onUpdated?: (application: RecruiterApplication) => void; onOpenConversation: (conversationId: string) => void }) {
  const { t } = useTranslation();

  const [busy, setBusy] = useState(false);
  const [messageError, setMessageError] = useState('');

  async function updateStatus(status: RecruiterApplication['status']) {
    if (!application) return;
    setBusy(true); setMessageError('');
    try { onUpdated?.(await api.updateApplicationStatus(token, application.id, status)); }
    catch (cause) { setMessageError(cause instanceof Error ? cause.message : t('recruiter-application-status-error')); }
    finally { setBusy(false); }
  }
  async function invite() {
    if (!application) return;
    setBusy(true); setMessageError('');
    try { onUpdated?.(await api.inviteToInterview(token, application.id)); }
    catch (cause) { setMessageError(cause instanceof Error ? cause.message : t('recruiter-invitation-error')); }
    finally { setBusy(false); }
  }
  async function message() {
    if (!application || busy) return;
    setBusy(true); setMessageError('');
    try {
      // Reuse the application's conversation so the recruiter and learner stay in one thread.
      const conversation = await api.createConversation(token, application.id);
      onClose();
      onOpenConversation(conversation.conversationId);
    } catch (cause) { setMessageError(cause instanceof Error ? cause.message : t('recruiter-conversation-open-error')); }
    finally { setBusy(false); }
  }

  return <Dialog open={Boolean(application)} onClose={() => { if (!busy) onClose(); }} fullWidth maxWidth="sm" scroll="paper" sx={{ '& .MuiDialog-paper': { borderRadius: { xs: 2, sm: 3 }, mx: { xs: 1, sm: 2 } } }}>
    <DialogTitle sx={{ p: { xs: 2, sm: 2.5 } }}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1}>
        <Typography variant="h6" fontWeight={850}>{t('web-ui-197')}</Typography>
        <IconButton aria-label={t('web-ui-155')} disabled={busy} onClick={onClose} size="small"><Close /></IconButton>
      </Stack>
    </DialogTitle>
    {application && <>
      <DialogContent dividers sx={{ p: { xs: 2, sm: 2.5 } }}>
        <Stack spacing={2.2}>
          <Stack direction="row" spacing={1.4} alignItems="center" sx={{ minWidth: 0 }}><Avatar sx={{ width: 62, height: 62, bgcolor: primaryTint, color: primary, fontSize: 23, flexShrink: 0 }}>{application.learner.displayName.slice(0, 1)}</Avatar><Box sx={{ minWidth: 0 }}><Typography fontWeight={850} fontSize={19} sx={{ overflowWrap: 'anywhere' }}>{application.learner.displayName}</Typography><Typography color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>{application.learner.email ?? t('web-extra-ui-041')}</Typography></Box></Stack>
          <Divider />
          <Box><Typography variant="overline" color="text.secondary">{t('web-ui-198')}</Typography><Typography fontSize={36} fontWeight={850} color={application.compatibilityScore != null && application.compatibilityScore >= application.matchThreshold ? success : warning}>{application.compatibilityScore?.toFixed(0) ?? '—'}%</Typography><LinearProgress variant="determinate" value={application.compatibilityScore ?? 0} sx={{ height: 9, borderRadius: 5, bgcolor: primarySoft, '& .MuiLinearProgress-bar': { bgcolor: primary } }} /></Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1 }}><Card variant="outlined"><CardContent><Typography variant="caption">{t('web-ui-055')}</Typography><Typography fontWeight={850} fontSize={22}>{application.practiceSummary.averageScore?.toFixed(1) ?? '—'}</Typography></CardContent></Card><Card variant="outlined"><CardContent><Typography variant="caption">{t('web-ui-199')}</Typography><Typography fontWeight={850} fontSize={22}>{application.practiceSummary.evaluatedSessions}</Typography></CardContent></Card></Box>
          <Paper variant="outlined" sx={{ p: 2, bgcolor: '#F4F8FF' }}><Typography fontWeight={750}>{t('web-ui-200')} {application.cv?.filename ?? t('web-extra-ui-042')}</Typography><Typography variant="body2" color="text.secondary" sx={{ mt: .7 }}>{application.matchingSkills.length ? t('recruiter-matching-skills', { skills: application.matchingSkills.join(', ') }) : t('web-extra-ui-043')}</Typography></Paper>
          {messageError && <Alert severity="error">{messageError}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ display: 'block', p: { xs: 2, sm: 2.5 } }}>
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1 }}>
          <Button fullWidth variant="contained" disabled={busy} onClick={invite} sx={{ gridColumn: '1 / -1', bgcolor: primary, minHeight: 46, whiteSpace: 'normal', lineHeight: 1.2 }}>{t('web-ui-201')}</Button>
          <Button fullWidth variant="outlined" disabled={busy} onClick={() => void updateStatus('SHORTLISTED')} sx={{ minHeight: 46, whiteSpace: 'normal', lineHeight: 1.2 }}>{t('recruiter-shortlist-action')}</Button>
          <Button fullWidth variant="outlined" color="error" disabled={busy} onClick={() => void updateStatus('REJECTED')} sx={{ minHeight: 46, whiteSpace: 'normal', lineHeight: 1.2 }}>{t('web-ui-203')}</Button>
          <Button fullWidth variant="outlined" disabled={busy || !application.learner.allowRecruiterMessages} onClick={() => void message()} sx={{ gridColumn: '1 / -1', minHeight: 46, whiteSpace: 'normal', lineHeight: 1.2 }}>{busy ? t('web-extra-ui-044') : t('web-extra-ui-045')}</Button>
        </Box>
      </DialogActions>
    </>}
  </Dialog>;
}

export const TalentDrawer = TalentDialog;
