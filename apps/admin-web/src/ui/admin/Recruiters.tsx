import { useCallback, useEffect, useState } from 'react';
import { Alert, Box, Button, Card, CardContent, Chip, MenuItem, Select, Stack, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography } from '@mui/material';
import type { RecruiterAccount, RecruiterAccountStatus } from '@interview/contracts';
import { api } from '../../infrastructure/apiClient';
import { useTranslation } from '../../i18n';
import { useWorkspaceRefreshListener, WorkspaceLoading, workspaceTokens } from '@interview/design-system';

const { border, primary } = workspaceTokens;

export function Recruiters({ token }: { token: string }) {
  const { t, locale } = useTranslation();
  const [rows, setRows] = useState<RecruiterAccount[]>([]);
  const [status, setStatus] = useState<RecruiterAccountStatus | ''>('PENDING');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      setRows(await api.recruiters(token, status, search));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t('admin-recruiters-load-error'));
    } finally {
      setLoading(false);
    }
  }, [search, status, t, token]);

  useEffect(() => {
    setLoading(true);
    const timer = window.setTimeout(() => void load(), 200);
    return () => window.clearTimeout(timer);
  }, [load]);
  useWorkspaceRefreshListener(() => void load());

  async function activate(recruiter: RecruiterAccount) {
    setBusyId(recruiter.id);
    setError('');
    setMessage('');
    try {
      const updated = await api.activateRecruiter(token, recruiter.id);
      setRows((current) => current.map((row) => row.id === updated.id ? updated : row));
      setMessage(t('admin-recruiter-activated', { name: updated.displayName }));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t('admin-recruiter-activation-error'));
    } finally {
      setBusyId('');
    }
  }

  return <Stack spacing={2.5}>
    <Box>
      <Typography variant="h4" fontWeight={850}>{t('admin-recruiters-title')}</Typography>
      <Typography color="text.secondary" sx={{ mt: .6 }}>{t('admin-recruiters-description')}</Typography>
    </Box>
    {error && <Alert severity="error">{error}</Alert>}
    {message && <Alert severity="success">{message}</Alert>}
    <Card sx={{ border: `1px solid ${border}`, boxShadow: 'none' }}>
      <CardContent>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.2}>
          <TextField size="small" fullWidth label={t('admin-recruiters-search')} value={search} onChange={(event) => setSearch(event.target.value)} />
          <Select size="small" value={status} onChange={(event) => setStatus(event.target.value as RecruiterAccountStatus | '')} sx={{ minWidth: { md: 190 } }}>
            <MenuItem value="PENDING">{t('admin-recruiter-status-pending')}</MenuItem>
            <MenuItem value="ACTIVE">{t('admin-recruiter-status-active')}</MenuItem>
            <MenuItem value="">{t('admin-recruiter-status-all')}</MenuItem>
          </Select>
        </Stack>
      </CardContent>
    </Card>
    <Card sx={{ border: `1px solid ${border}`, boxShadow: 'none', overflow: 'auto' }}>
      <CardContent sx={{ p: 0 }}>
        {loading ? <WorkspaceLoading /> : <Table size="small">
          <TableHead><TableRow>
            <TableCell>{t('admin-recruiter-name')}</TableCell>
            <TableCell>{t('admin-recruiter-email')}</TableCell>
            <TableCell>{t('admin-recruiter-created')}</TableCell>
            <TableCell>{t('admin-recruiter-status')}</TableCell>
            <TableCell align="right">{t('web-ui-079')}</TableCell>
          </TableRow></TableHead>
          <TableBody>
            {rows.map((row) => <TableRow key={row.id} hover>
              <TableCell><Typography fontWeight={700}>{row.displayName}</Typography></TableCell>
              <TableCell>{row.email}</TableCell>
              <TableCell>{new Date(row.createdAt).toLocaleDateString(locale)}</TableCell>
              <TableCell><Chip size="small" label={row.status === 'ACTIVE' ? t('admin-recruiter-status-active') : t('admin-recruiter-status-pending')} color={row.status === 'ACTIVE' ? 'success' : 'warning'} /></TableCell>
              <TableCell align="right">
                {row.status === 'PENDING' && <Button size="small" variant="contained" disabled={Boolean(busyId)} onClick={() => void activate(row)} sx={{ bgcolor: primary }}>
                  {busyId === row.id ? t('admin-recruiter-activating') : t('admin-recruiter-activate')}
                </Button>}
              </TableCell>
            </TableRow>)}
            {!rows.length && <TableRow><TableCell colSpan={5}><Typography color="text.secondary" sx={{ p: 3, textAlign: 'center' }}>{t('admin-recruiters-empty')}</Typography></TableCell></TableRow>}
          </TableBody>
        </Table>}
      </CardContent>
    </Card>
  </Stack>;
}
