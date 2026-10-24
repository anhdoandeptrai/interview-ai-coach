import { useState } from 'react';
import { Alert, Box, Button, Card, CircularProgress, Divider, Stack, TextField, Typography } from '@mui/material';
import type { Session } from '@interview/contracts';
import { api, sessionStore } from '../infrastructure/apiClient';
import { useTranslation } from '../i18n';
import { workspaceTokens } from '@interview/design-system';

export function RecruiterAuth({ onLogin }: { onLogin: (session: Session) => void }) {
  const { t } = useTranslation();
  const [register, setRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      if (register) {
        await api.register({ email, password, displayName });
        setRegister(false);
        setNotice(t('recruiter-registration-pending'));
        return;
      }
      const session = await api.login(email, password);
      if (!session.user.roles.includes('RECRUITER')) throw new Error(t('auth-role-recruiter-error'));
      sessionStore.write(session);
      onLogin(session);
    } catch (cause) {
      setError(cause instanceof Error && 'status' in cause && cause.status === 403
        ? t('recruiter-account-pending')
        : cause instanceof Error ? cause.message : t('common-something-went-wrong'));
    } finally {
      setBusy(false);
    }
  }

  return <Box sx={{ minHeight: '100vh', bgcolor: workspaceTokens.background, display: 'grid', placeItems: 'center', p: 3 }}><Card sx={{ width: 'min(1120px, 100%)', minHeight: 650, display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1.05fr' }, overflow: 'hidden', borderRadius: 3, boxShadow: '0 18px 65px rgba(37,99,235,.12)' }}><Box sx={{ p: { xs: 3, md: 6 }, position: 'relative', overflow: 'hidden', bgcolor: workspaceTokens.primarySoft, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}><Box sx={{ position: 'relative', zIndex: 1, maxWidth: 380, mx: 'auto' }}><Box component="img" src="/brand/logo-horizontal.png" alt={t('web-ui-009')} sx={{ width: 260, maxWidth: '100%', mb: 5 }} /><Typography sx={{ fontWeight: 850, fontSize: { xs: 30, md: 40 }, color: workspaceTokens.navy, lineHeight: 1.08 }}>{register ? t('web-extra-ui-025') : t('web-extra-ui-026')}</Typography><Typography sx={{ mt: 2, color: workspaceTokens.muted, fontSize: 16, lineHeight: 1.6 }}>{t('web-ui-129')}</Typography></Box><Box sx={{ position: 'absolute', width: 430, height: 430, borderRadius: '50%', bgcolor: workspaceTokens.primaryTint, opacity: .42, right: -180, bottom: -210 }} /></Box><Box component="form" onSubmit={submit} sx={{ p: { xs: 3, md: 7 }, display: 'flex', alignItems: 'center' }}><Stack spacing={2.5} sx={{ width: '100%', maxWidth: 420, mx: 'auto' }}><Box><Typography sx={{ color: workspaceTokens.ink, fontSize: 28, fontWeight: 850 }}>{register ? t('web-extra-ui-027') : t('web-extra-ui-028')}</Typography><Typography color="text.secondary" sx={{ mt: 1 }}>{register ? t('web-extra-ui-029') : t('web-extra-ui-030')}</Typography></Box>{notice && <Alert severity="success">{notice}</Alert>}{error && <Alert severity="error">{error}</Alert>}{register && <TextField label={t('web-ui-115')} value={displayName} onChange={e => setDisplayName(e.target.value)} fullWidth />}<TextField label={t('web-ui-013')} value={email} onChange={e => setEmail(e.target.value)} fullWidth autoComplete="email" /><TextField label={t('web-ui-014')} type="password" value={password} onChange={e => setPassword(e.target.value)} fullWidth autoComplete={register ? 'new-password' : 'current-password'} /><Button type="submit" variant="contained" disabled={busy} size="large" sx={{ bgcolor: workspaceTokens.primary, py: 1.45 }}>{busy ? <CircularProgress size={22} color="inherit" /> : register ? t('web-extra-ui-031') : t('web-extra-ui-047')}</Button><Divider><Typography variant="caption" color="text.secondary">{t('web-ui-015')}</Typography></Divider><Button variant="outlined" size="large" sx={{ borderColor: workspaceTokens.border, color: workspaceTokens.ink }}>{t('web-ui-130')}</Button><Button onClick={() => { setRegister(!register); setNotice(''); setError(''); }} sx={{ color: workspaceTokens.primary }}>{register ? t('web-extra-ui-032') : t('web-extra-ui-033')}</Button></Stack></Box></Card></Box>;
}
