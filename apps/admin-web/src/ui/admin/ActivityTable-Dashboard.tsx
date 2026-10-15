import { useEffect, useState } from 'react';
import { Alert, Avatar, Box, Button, Card, CardContent, Chip, MenuItem, Select, Stack, Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material';
import { AssessmentOutlined, DownloadOutlined, MemoryOutlined, PeopleAltOutlined, ShieldOutlined } from '@mui/icons-material';
import type { AdminLearner, AnalyticsActivityPoint, AnalyticsOverview } from '@interview/contracts';
import { WorkspaceKpi, WorkspaceLoading, workspaceTokens } from '@interview/design-system';
import { api } from '../../infrastructure/apiClient';

const { primary, border, ink } = workspaceTokens;

export function ActivityTable({ rows }: { rows: AdminLearner[] }) {
  if (!rows.length) return <Typography color="text.secondary" sx={{ py: 3 }}>Chưa có hoạt động để hiển thị.</Typography>;
  return <Table size="small"><TableHead><TableRow><TableCell>Người học</TableCell><TableCell>Buổi luyện tập</TableCell><TableCell>Điểm trung bình</TableCell><TableCell>Trạng thái coaching</TableCell><TableCell align="right">Cập nhật</TableCell></TableRow></TableHead><TableBody>{rows.map((row) => <TableRow key={row.id} hover><TableCell><Stack direction="row" spacing={1.2} alignItems="center"><Avatar sx={{ width: 31, height: 31, bgcolor: '#BFDBFE', color: primary, fontSize: 13 }}>{row.displayName.slice(0, 1)}</Avatar><Box><Typography fontWeight={700} fontSize={13}>{row.displayName}</Typography><Typography variant="caption" color="text.secondary">{row.email}</Typography></Box></Stack></TableCell><TableCell>{row.completedSessions}/{row.sessions}</TableCell><TableCell sx={{ fontWeight: 750 }}>{row.averageScore == null ? '—' : row.averageScore.toFixed(1)}</TableCell><TableCell><Chip size="small" label={row.mediaReadiness === 'READY' ? 'Sẵn sàng' : row.mediaReadiness === 'PENDING' ? 'Đang chờ' : 'Thiếu dữ liệu'} sx={{ bgcolor: row.mediaReadiness === 'READY' ? '#E4F6ED' : '#FFF0D9', color: row.mediaReadiness === 'READY' ? '#24754C' : '#976019', fontWeight: 700 }} /></TableCell><TableCell align="right">{new Date(row.lastActiveAt).toLocaleDateString('vi-VN')}</TableCell></TableRow>)}</TableBody></Table>;
}

function ActivityChart({ points }: { points: AnalyticsActivityPoint[] }) {
  const max = Math.max(...points.map((point) => point.completedSessions), 1);
  const values = points.length ? points : [{ date: new Date().toISOString().slice(0, 10), completedSessions: 0, evaluationsSucceeded: 0, averageScore: null }];
  const coordinates = values.map((point, index) => `${(index * 600) / Math.max(values.length - 1, 1)},${230 - (point.completedSessions / max) * 190}`).join(' ');
  return <Box sx={{ height: 230, mt: 2 }}><svg viewBox="0 0 600 230" width="100%" height="100%" preserveAspectRatio="none"><polyline points={coordinates} fill="none" stroke="#2563EB" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg></Box>;
}

export function Dashboard({ token }: { token: string }) {
  const [analytics, setAnalytics] = useState<AnalyticsOverview | null>(null);
  const [activity, setActivity] = useState<AnalyticsActivityPoint[]>([]);
  const [learners, setLearners] = useState<AdminLearner[]>([]);
  const [days, setDays] = useState(30);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    setBusy(true);
    Promise.all([api.analytics(token), api.activity(token, days), api.learners(token)])
      .then(([overview, points, rows]) => { setAnalytics(overview); setActivity(points); setLearners(rows); })
      .catch((cause) => setError(cause instanceof Error ? cause.message : 'Không thể tải dữ liệu'))
      .finally(() => setBusy(false));
  }, [token, days]);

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
  return <Stack spacing={2.5}><Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" gap={1}><Box><Typography variant="h4" fontWeight={850}>Tổng quan hệ thống</Typography><Typography color="text.secondary" sx={{ mt: .6 }}>Theo dõi nhịp học tập, chất lượng dữ liệu và hiệu suất AI.</Typography></Box><Button variant="outlined" onClick={exportReport} disabled={exporting} startIcon={<DownloadOutlined />} sx={{ alignSelf: { md: 'center' }, borderColor: border, color: ink }}>{exporting ? 'Đang xuất...' : 'Xuất báo cáo'}</Button></Stack><Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', xl: 'repeat(4, 1fr)' }, gap: 1.8 }}><WorkspaceKpi icon={<PeopleAltOutlined />} label="Người học hoạt động" value={analytics?.activeLearners ?? 0} trend="Dữ liệu thật từ hệ thống" color="#DBEAFE" /><WorkspaceKpi icon={<AssessmentOutlined />} label="Buổi đã hoàn thành" value={analytics?.completedSessions ?? 0} trend="Dữ liệu thật từ hệ thống" color="#E0F2FE" /><WorkspaceKpi icon={<ShieldOutlined />} label="Đánh giá thành công" value={analytics?.evaluationsSucceeded ?? 0} trend="Dữ liệu thật từ worker" color="#E3F5EE" /><WorkspaceKpi icon={<MemoryOutlined />} label="Coaching đủ dữ liệu" value={`${percent}%`} trend="Không bao gồm raw media" color="#FFF0D9" /></Box><Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1.65fr 1fr' }, gap: 2 }}><Card sx={{ border: '1px solid ' + border, boxShadow: 'none', borderRadius: 2 }}><CardContent sx={{ p: 2.6 }}><Stack direction="row" justifyContent="space-between"><Box><Typography fontWeight={800}>Hoạt động luyện tập</Typography><Typography variant="body2" color="text.secondary">Số buổi hoàn thành theo ngày</Typography></Box><Select size="small" value={days} onChange={(event) => setDays(Number(event.target.value))} sx={{ minWidth: 105, fontSize: 13 }}><MenuItem value={7}>7 ngày</MenuItem><MenuItem value={30}>30 ngày</MenuItem><MenuItem value={90}>90 ngày</MenuItem></Select></Stack><ActivityChart points={activity} /><Stack direction="row" justifyContent="space-between"><Typography variant="caption" color="text.secondary">{activity[0]?.date ?? '—'}</Typography><Typography variant="caption" color="text.secondary">{lastActivity?.date ?? '—'}</Typography></Stack></CardContent></Card><Card sx={{ border: '1px solid ' + border, boxShadow: 'none', borderRadius: 2 }}><CardContent sx={{ p: 2.6 }}><Typography fontWeight={800}>Mức sẵn sàng coaching</Typography><Typography variant="body2" color="text.secondary">Tín hiệu aggregate từ thiết bị</Typography><Box sx={{ display: 'grid', placeItems: 'center', my: 2.8 }}><Box sx={{ width: 160, height: 160, borderRadius: '50%', background: `conic-gradient(${primary} ${percent * 3.6}deg, #DBEAFE 0deg)`, display: 'grid', placeItems: 'center' }}><Box sx={{ width: 116, height: 116, borderRadius: '50%', bgcolor: '#fff', display: 'grid', placeItems: 'center' }}><Typography sx={{ fontWeight: 850, fontSize: 25 }}>{percent}%</Typography></Box></Box></Box><Stack spacing={1}><Stack direction="row" justifyContent="space-between"><Typography variant="body2">Đã có dữ liệu</Typography><Typography fontWeight={750}>{analytics?.coachingReady ?? 0}</Typography></Stack><Stack direction="row" justifyContent="space-between"><Typography variant="body2">Chưa đủ dữ liệu</Typography><Typography fontWeight={750}>{Math.max(0, (analytics?.coachingSessions ?? 0) - (analytics?.coachingReady ?? 0))}</Typography></Stack></Stack></CardContent></Card></Box><Card sx={{ border: '1px solid ' + border, boxShadow: 'none', borderRadius: 2 }}><CardContent sx={{ p: 2.6 }}><Typography fontWeight={800}>Hoạt động gần đây</Typography><Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>Tín hiệu mới nhất trên hệ thống</Typography><ActivityTable rows={learners.slice(0, 5)} /></CardContent></Card></Stack>;
}
