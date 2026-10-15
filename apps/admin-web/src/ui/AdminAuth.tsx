import { useState } from 'react';
import { Alert, Box, Button, Card, CircularProgress, Divider, Stack, TextField, Typography } from '@mui/material';
import type { Session } from '@interview/contracts';
import { api, sessionStore } from '../infrastructure/apiClient';
import { useTranslation } from '../i18n';
import { workspaceTokens } from '@interview/design-system';

export function AdminAuth({ onLogin }: { onLogin: (session: Session) => void }) {
  const { t } = useTranslation();
  const [email, setEmail] = useState('devadmin@gmail.com');
  const [password, setPassword] = useState('123456');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError('');
    try { const session = await api.login(email, password); if (!session.user.roles.includes('UNIVERSITY_ADMIN')) throw new Error('Tài khoản này không có quyền quản trị trường.'); sessionStore.write(session); onLogin(session); }
    catch (cause) { setError(cause instanceof Error ? cause.message : t('auth-error')); }
    finally { setBusy(false); }
  }
  return <Box sx={{ minHeight: '100vh', bgcolor: '#F4F8FF', display: 'grid', placeItems: 'center', p: 3 }}>
    <Card sx={{ width: 'min(1120px, 100%)', minHeight: 650, display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1.05fr' }, overflow: 'hidden', borderRadius: 3, boxShadow: '0 18px 65px rgba(53,19,41,.14)' }}>
      <Box sx={{ p: { xs: 3, md: 6 }, position: 'relative', overflow: 'hidden', bgcolor: '#EFF6FF', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
        <Box sx={{ position: 'relative', zIndex: 1, maxWidth: 370, mx: 'auto' }}><Box component="img" src="/brand/logo-horizontal.png" alt="Logo Trường Đại học Kinh tế - Tài chính Thành phố Hồ Chí Minh" sx={{ width: 260, maxWidth: '100%', mb: 5 }} /><Typography sx={{ fontWeight: 850, fontSize: { xs: 30, md: 40 }, color: workspaceTokens.navy, lineHeight: 1.08 }}>Đăng nhập quản trị</Typography><Typography sx={{ mt: 2, color: '#475569', fontSize: 16, lineHeight: 1.6 }}>Điều hành dữ liệu học tập, mô hình AI và hành trình phát triển của người học.</Typography></Box>
        <Box sx={{ position: 'absolute', width: 430, height: 430, borderRadius: '50%', bgcolor: '#DBEAFE', opacity: .42, right: -180, bottom: -210 }} />
      </Box>
      <Box component="form" onSubmit={submit} sx={{ p: { xs: 3, md: 7 }, display: 'flex', alignItems: 'center' }}><Stack spacing={3} sx={{ width: '100%', maxWidth: 420, mx: 'auto' }}><Box><Typography sx={{ color: workspaceTokens.ink, fontSize: 28, fontWeight: 850 }}>Đăng nhập quản trị</Typography><Typography color="text.secondary" sx={{ mt: 1 }}>Chào mừng trở lại. Hãy tiếp tục quản lý hệ thống.</Typography></Box>{error && <Alert severity="error">{error}</Alert>}<TextField label="Email" value={email} onChange={e => setEmail(e.target.value)} fullWidth autoComplete="email" /><TextField label="Mật khẩu" type="password" value={password} onChange={e => setPassword(e.target.value)} fullWidth autoComplete="current-password" /><Button type="submit" variant="contained" disabled={busy} size="large" sx={{ bgcolor: workspaceTokens.primary, py: 1.45 }}>{busy ? <CircularProgress size={22} color="inherit" /> : 'Đăng nhập'}</Button><Divider><Typography variant="caption" color="text.secondary">hoặc</Typography></Divider><Button variant="outlined" size="large" sx={{ py: 1.3, borderColor: workspaceTokens.border, color: workspaceTokens.ink }}>Đăng nhập với Google</Button></Stack></Box>
    </Card>
  </Box>;
}
