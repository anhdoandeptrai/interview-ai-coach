import { useTranslation } from '../../i18n';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Box, Button, Card, CardContent, Chip, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Select, Stack, Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material';
import type { OrganizationStatus } from '@interview/contracts';
import type { AdminOrganization } from '../../infrastructure/apiClient';
import { api } from '../../infrastructure/apiClient';
import { useWorkspaceRefreshListener, WorkspaceLoading, workspaceTokens } from '@interview/design-system';

const { border, primary } = workspaceTokens;

export function OrganizationVerification({ token }: { token: string }) {
  const { t } = useTranslation();

  const [status, setStatus] = useState<OrganizationStatus | ''>('PENDING');
  const [rows, setRows] = useState<AdminOrganization[]>([]);
  const [pending, setPending] = useState<{ id: string; name: string; next: OrganizationStatus } | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const load = useCallback(() => { setError(''); api.organizations(token, status).then(setRows).catch((cause) => setError(cause instanceof Error ? cause.message : t('admin-organizations-load-error'))).finally(() => setBusy(false)); }, [status, t, token]);
  useEffect(() => { setBusy(true); load(); }, [load]);
  useWorkspaceRefreshListener(load);
  async function update() {
    if (!pending) return;
    const action = pending;
    setPending(null);
    try { await api.updateOrganizationStatus(token, action.id, action.next); load(); } catch (cause) { setError(cause instanceof Error ? cause.message : t('admin-organization-update-error')); }
  }
  return <Stack spacing={2.5}><Stack direction={{ xs: 'column', xl: 'row' }} justifyContent="space-between" alignItems={{ xl: 'center' }} gap={1.5} sx={{ minWidth: 0 }}><Box sx={{ minWidth: 0 }}><Typography variant="h4" fontWeight={850}>{t('web-ui-004')}</Typography><Typography color="text.secondary" sx={{ mt: .6 }}>{t('web-ui-088')}</Typography></Box><Select size="small" value={status} onChange={(event) => setStatus(event.target.value as OrganizationStatus | '')} sx={{ width: { xs: '100%', xl: 'auto' }, minWidth: 0 }}><MenuItem value="">{t('web-ui-089')}</MenuItem><MenuItem value="PENDING">{t('web-ui-061')}</MenuItem><MenuItem value="VERIFIED">{t('web-ui-090')}</MenuItem><MenuItem value="SUSPENDED">{t('web-ui-091')}</MenuItem></Select></Stack>{error && <Alert severity="error">{error}</Alert>}<Card sx={{ border: '1px solid ' + border, boxShadow: 'none', minWidth: 0, overflowX: 'auto' }}><CardContent>{busy ? <WorkspaceLoading /> : !rows.length ? <Typography color="text.secondary">{t('admin-organizations-empty')}</Typography> : <Table size="small"><TableHead><TableRow><TableCell>{t('web-ui-076')}</TableCell><TableCell>{t('web-ui-093')}</TableCell><TableCell>{t('web-ui-094')}</TableCell><TableCell>{t('web-ui-078')}</TableCell><TableCell align="right">{t('web-ui-079')}</TableCell></TableRow></TableHead><TableBody>{rows.map((row) => <TableRow key={row.id}><TableCell><Typography fontWeight={750}>{row.name}</Typography><Typography variant="caption" color="text.secondary">{row.slug}</Typography></TableCell><TableCell>{row._count.members}</TableCell><TableCell>{row._count.opportunities}</TableCell><TableCell><Chip size="small" label={row.status === 'VERIFIED' ? t('web-ui-090') : row.status === 'SUSPENDED' ? t('web-ui-091') : t('web-ui-061')} color={row.status === 'VERIFIED' ? 'success' : row.status === 'SUSPENDED' ? 'error' : 'warning'} /></TableCell><TableCell align="right"><Stack direction="row" spacing={1} justifyContent="flex-end">{row.status !== 'VERIFIED' && <Button size="small" variant="contained" onClick={() => setPending({ id: row.id, name: row.name, next: 'VERIFIED' })} sx={{ bgcolor: primary }}>{t('web-ui-095')}</Button>}{row.status !== 'SUSPENDED' && <Button size="small" color="warning" onClick={() => setPending({ id: row.id, name: row.name, next: 'SUSPENDED' })}>{t('web-ui-091')}</Button>}</Stack></TableCell></TableRow>)}</TableBody></Table>}</CardContent></Card><Dialog open={Boolean(pending)} onClose={() => setPending(null)}><DialogTitle>{pending?.next === 'SUSPENDED' ? t('web-extra-ui-016') : t('web-extra-ui-017')}</DialogTitle><DialogContent><Typography>{pending?.name}</Typography><Typography color="text.secondary" sx={{ mt: 1 }}>{pending?.next === 'SUSPENDED' ? t('web-extra-ui-018') : t('web-extra-ui-019')}</Typography></DialogContent><DialogActions><Button onClick={() => setPending(null)}>{t('web-ui-087')}</Button><Button variant="contained" color={pending?.next === 'SUSPENDED' ? 'warning' : 'primary'} onClick={() => void update()}>{t('web-ui-096')}</Button></DialogActions></Dialog></Stack>;
}
