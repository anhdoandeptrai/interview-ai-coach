import { useEffect, useState } from 'react';
import { Alert, Button, Card, CardContent, Chip, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Select, Stack, Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material';
import type { OrganizationStatus } from '@interview/contracts';
import type { AdminOrganization } from '../../infrastructure/apiClient';
import { api } from '../../infrastructure/apiClient';
import { WorkspaceLoading, workspaceTokens } from '@interview/design-system';

const { border, primary } = workspaceTokens;

export function OrganizationVerification({ token }: { token: string }) {
  const [status, setStatus] = useState<OrganizationStatus | ''>('PENDING');
  const [rows, setRows] = useState<AdminOrganization[]>([]);
  const [pending, setPending] = useState<{ id: string; name: string; next: OrganizationStatus } | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const load = () => { setBusy(true); setError(''); api.organizations(token, status).then(setRows).catch((cause) => setError(cause instanceof Error ? cause.message : 'Không thể tải organization')).finally(() => setBusy(false)); };
  useEffect(load, [token, status]);
  async function update() {
    if (!pending) return;
    const action = pending;
    setPending(null);
    try { await api.updateOrganizationStatus(token, action.id, action.next); load(); } catch (cause) { setError(cause instanceof Error ? cause.message : 'Không thể cập nhật trạng thái'); }
  }
  return <Stack spacing={2.5}><Stack direction="row" justifyContent="space-between" alignItems="center"><div><Typography variant="h4" fontWeight={850}>Xác minh tổ chức</Typography><Typography color="text.secondary" sx={{ mt: .6 }}>Duyệt organization trước khi recruiter được publish bài tuyển dụng.</Typography></div><Select size="small" value={status} onChange={(event) => setStatus(event.target.value as OrganizationStatus | '')}><MenuItem value="">Tất cả</MenuItem><MenuItem value="PENDING">Đang chờ</MenuItem><MenuItem value="VERIFIED">Đã xác minh</MenuItem><MenuItem value="SUSPENDED">Tạm dừng</MenuItem></Select></Stack>{error && <Alert severity="error">{error}</Alert>}<Card sx={{ border: '1px solid ' + border, boxShadow: 'none', overflow: 'auto' }}><CardContent>{busy ? <WorkspaceLoading /> : !rows.length ? <Typography color="text.secondary">Không có organization phù hợp.</Typography> : <Table size="small"><TableHead><TableRow><TableCell>Tổ chức</TableCell><TableCell>Thành viên</TableCell><TableCell>Bài tuyển dụng</TableCell><TableCell>Trạng thái</TableCell><TableCell align="right">Thao tác</TableCell></TableRow></TableHead><TableBody>{rows.map((row) => <TableRow key={row.id}><TableCell><Typography fontWeight={750}>{row.name}</Typography><Typography variant="caption" color="text.secondary">{row.slug}</Typography></TableCell><TableCell>{row._count.members}</TableCell><TableCell>{row._count.opportunities}</TableCell><TableCell><Chip size="small" label={row.status} /></TableCell><TableCell align="right"><Stack direction="row" spacing={1} justifyContent="flex-end">{row.status !== 'VERIFIED' && <Button size="small" variant="contained" onClick={() => setPending({ id: row.id, name: row.name, next: 'VERIFIED' })} sx={{ bgcolor: primary }}>Xác minh</Button>}{row.status !== 'SUSPENDED' && <Button size="small" color="warning" onClick={() => setPending({ id: row.id, name: row.name, next: 'SUSPENDED' })}>Tạm dừng</Button>}</Stack></TableCell></TableRow>)}</TableBody></Table>}</CardContent></Card><Dialog open={Boolean(pending)} onClose={() => setPending(null)}><DialogTitle>{pending?.next === 'SUSPENDED' ? 'Tạm dừng organization?' : 'Xác minh organization?'}</DialogTitle><DialogContent><Typography>{pending?.name}</Typography><Typography color="text.secondary" sx={{ mt: 1 }}>{pending?.next === 'SUSPENDED' ? 'Recruiter sẽ không thể tiếp tục publish cơ hội từ organization này.' : 'Recruiter sẽ được phép publish cơ hội sau khi xác minh.'}</Typography></DialogContent><DialogActions><Button onClick={() => setPending(null)}>Hủy</Button><Button variant="contained" color={pending?.next === 'SUSPENDED' ? 'warning' : 'primary'} onClick={() => void update()}>Xác nhận</Button></DialogActions></Dialog></Stack>;
}
