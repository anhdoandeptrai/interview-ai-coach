import { useTranslation } from '../../i18n';
import { useEffect, useState } from 'react';
import { Alert, Box, Button, Card, CardContent, Chip, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Select, Stack, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography } from '@mui/material';
import type { OpportunityStatus } from '@interview/contracts';
import type { AdminOpportunity } from '../../infrastructure/apiClient';
import { api } from '../../infrastructure/apiClient';
import { WORKSPACE_REALTIME_EVENT, WORKSPACE_REFRESH_EVENT, WorkspaceLoading, workspaceTokens } from '@interview/design-system';

const { border, primary } = workspaceTokens;
type ChangeRequest = { row: AdminOpportunity; status: OpportunityStatus } | null;

export function Moderation({ token }: { token: string }) {
  const { t, locale } = useTranslation();
  
  const [rows, setRows] = useState<AdminOpportunity[]>([]);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [selected, setSelected] = useState<AdminOpportunity | null>(null);
  const [pending, setPending] = useState<ChangeRequest>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    let active = true;
    let requestInFlight = false;
    let initialTimer: number | undefined;

    const loadRows = async (showLoading = false) => {
      if (!active || requestInFlight) return;
      requestInFlight = true;
      if (showLoading) setLoading(true);
      try {
        const items = await api.opportunities(token, search, status);
        if (active) {
          setRows(items);
          setSelected((current) => current ? items.find((item) => item.id === current.id) ?? current : null);
          setError('');
        }
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : t('admin-jobs-load-error'));
      } finally {
        requestInFlight = false;
        if (active) {
          setLoading(false);
        }
      }
    };
    const onRefresh = () => {
      if (document.visibilityState === 'visible') void loadRows();
    };
    const onRealtime = (event: Event) => {
      const type = (event as CustomEvent<{ type?: string }>).detail?.type;
      if (document.visibilityState === 'visible' && type && type !== 'realtime.disconnected') void loadRows();
    };

    initialTimer = window.setTimeout(() => {
      initialTimer = undefined;
      void loadRows(true);
    }, 250);
    window.addEventListener(WORKSPACE_REFRESH_EVENT, onRefresh);
    window.addEventListener(WORKSPACE_REALTIME_EVENT, onRealtime);

    return () => {
      active = false;
      if (initialTimer !== undefined) window.clearTimeout(initialTimer);
      window.removeEventListener(WORKSPACE_REFRESH_EVENT, onRefresh);
      window.removeEventListener(WORKSPACE_REALTIME_EVENT, onRealtime);
    };
  }, [token, search, status, locale]);

  async function confirmChange() {
    if (!pending) return;
    setBusy(true);
    setError('');
    try {
      await api.updateOpportunityStatus(token, pending.row.id, pending.status);
      setMessage(pending.status === 'CLOSED' ? t('admin-job-closed') : t('admin-job-published'));
      setPending(null);
      setRows(await api.opportunities(token, search, status));
    } catch (cause) { setError(cause instanceof Error ? cause.message : t('admin-job-update-error')); }
    finally { setBusy(false); }
  }

  return <Stack spacing={2.5}>
    <Box><Typography variant="h4" fontWeight={850}>{t('web-ui-068')}</Typography><Typography color="text.secondary" sx={{ mt: .6 }}>{t('web-ui-069')}</Typography><Typography variant="caption" color="text.secondary">{t('admin-jobs-live-refresh')}</Typography></Box>
    {error && <Alert severity="error">{error}</Alert>}
    {message && <Alert severity="success">{message}</Alert>}
    <Card sx={{ border: '1px solid ' + border, boxShadow: 'none' }}><CardContent>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(220px, 1fr) minmax(160px, .7fr)' }, gap: 1.2, alignItems: 'center' }}>
          <TextField size="small" fullWidth label={t('web-ui-070')} value={search} onChange={(event) => setSearch(event.target.value)} sx={{ minWidth: 0, maxWidth: { md: 500 } }} />
          <Select size="small" value={status} displayEmpty onChange={(event) => setStatus(event.target.value)} sx={{ minWidth: 0 }}>
            <MenuItem value="">{t('web-ui-071')}</MenuItem><MenuItem value="DRAFT">{t('web-ui-072')}</MenuItem><MenuItem value="PUBLISHED">{t('web-ui-073')}</MenuItem><MenuItem value="CLOSED">{t('web-ui-074')}</MenuItem>
          </Select>
      </Box>
    </CardContent></Card>
    <Card sx={{ border: '1px solid ' + border, boxShadow: 'none', overflow: 'auto' }}><CardContent sx={{ p: 0 }}>
      {loading ? <WorkspaceLoading /> : <Table size="small">
        <TableHead><TableRow><TableCell>{t('web-ui-075')}</TableCell><TableCell>{t('web-ui-076')}</TableCell><TableCell>{t('web-ui-077')}</TableCell><TableCell>{t('web-ui-078')}</TableCell><TableCell>{t('web-ui-021')}</TableCell><TableCell align="right">{t('web-ui-079')}</TableCell></TableRow></TableHead>
        <TableBody>
          {rows.map((row) => <TableRow key={row.id} hover>
            <TableCell><Button onClick={() => setSelected(row)} sx={{ p: 0, justifyContent: 'flex-start', textAlign: 'left', color: primary, fontWeight: 750 }}>{row.title}</Button></TableCell>
            <TableCell><Typography fontWeight={650}>{row.organization.name}</Typography><Typography variant="caption" color="text.secondary">{row.organization.status === 'VERIFIED' ? t('web-ui-090') : row.organization.status === 'SUSPENDED' ? t('web-ui-091') : t('web-ui-061')}</Typography></TableCell>
            <TableCell>{row.applicationCount}</TableCell>
            <TableCell><Chip size="small" label={row.status === 'PUBLISHED' ? t('web-ui-073') : row.status === 'CLOSED' ? t('web-ui-074') : t('web-ui-072')} color={row.status === 'PUBLISHED' ? 'success' : row.status === 'CLOSED' ? 'default' : 'warning'} /></TableCell>
            <TableCell>{new Date(row.updatedAt).toLocaleDateString(locale)}</TableCell>
            <TableCell align="right"><Stack direction="row" justifyContent="flex-end" spacing={.5}>
              {row.status !== 'CLOSED' && <Button size="small" color="warning" onClick={() => setPending({ row, status: 'CLOSED' })}>{t('web-ui-080')}</Button>}
              {row.status !== 'PUBLISHED' && <Button size="small" variant="contained" disabled={row.organization.status !== 'VERIFIED'} onClick={() => setPending({ row, status: 'PUBLISHED' })} sx={{ bgcolor: primary }}>{t('web-ui-081')}</Button>}
            </Stack></TableCell>
          </TableRow>)}
          {!rows.length && <TableRow><TableCell colSpan={6}><Typography color="text.secondary" sx={{ p: 3, textAlign: 'center' }}>{t('web-ui-082')}</Typography></TableCell></TableRow>}
        </TableBody>
      </Table>}
    </CardContent></Card>
    <Dialog open={Boolean(selected)} onClose={() => setSelected(null)} fullWidth maxWidth="sm">
      <DialogTitle>{selected?.title}</DialogTitle>
      <DialogContent><Stack spacing={1.5} sx={{ mt: 1 }}>
        <Typography variant="body2" color="text.secondary">{selected?.organization.name} · {selected?.organization.status === 'VERIFIED' ? t('web-ui-090') : selected?.organization.status === 'SUSPENDED' ? t('web-ui-091') : t('web-ui-061')} · {selected?.status === 'PUBLISHED' ? t('web-ui-073') : selected?.status === 'CLOSED' ? t('web-ui-074') : t('web-ui-072')}</Typography>
        <Typography sx={{ whiteSpace: 'pre-wrap' }}>{selected?.description}</Typography>
        <Typography variant="body2"><strong>{t('web-ui-083')}</strong> {selected?.requiredSkills.join(', ') || t('web-extra-ui-010')}</Typography>
        <Typography variant="body2"><strong>{t('web-ui-084')}</strong> {selected?.preferredSkills.join(', ') || t('web-extra-ui-010')}</Typography>
        <Typography variant="body2"><strong>{t('web-ui-085')}</strong> {selected?.applicationCount ?? 0}</Typography>
      </Stack></DialogContent>
      <DialogActions><Button onClick={() => setSelected(null)}>{t('web-ui-086')}</Button></DialogActions>
    </Dialog>
    <Dialog open={Boolean(pending)} onClose={() => !busy && setPending(null)}>
      <DialogTitle>{pending?.status === 'CLOSED' ? t('web-extra-ui-011') : t('web-extra-ui-012')}</DialogTitle>
      <DialogContent><Typography>{pending?.row.title} · {pending?.row.organization.name}</Typography><Typography color="text.secondary" sx={{ mt: 1 }}>{pending?.status === 'CLOSED' ? t('web-extra-ui-013') : t('web-extra-ui-014')}</Typography></DialogContent>
      <DialogActions><Button disabled={busy} onClick={() => setPending(null)}>{t('web-ui-087')}</Button><Button disabled={busy} variant="contained" color={pending?.status === 'CLOSED' ? 'warning' : 'primary'} onClick={() => void confirmChange()}>{busy ? t('web-extra-ui-015') : t('web-ui-096')}</Button></DialogActions>
    </Dialog>
  </Stack>;
}
