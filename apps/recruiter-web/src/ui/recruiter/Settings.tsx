import { useEffect, useState } from 'react';
import { Alert, Box, Button, Card, CardContent, Divider, MenuItem, Select, Stack, Tab, Tabs, TextField, Typography } from '@mui/material';
import type { Organization, UserProfile, UserSettings } from '@interview/contracts';
import { api } from '../../infrastructure/apiClient';
import { useTranslation } from '../../i18n';
import { workspaceTokens } from '@interview/design-system';

const { primary, border } = workspaceTokens;

export function Settings({ token, user }: { token: string; user: UserProfile | null }) {
  const { locale, setLocale, t } = useTranslation();
  const [tab, setTab] = useState(0);
  const [organization, setOrganization] = useState<Organization | null>(null);
  const availableLocales: Array<{ locale: string; name: string }> = [
    { locale: 'vi', name: 'Tiếng Việt' },
    { locale: 'en', name: 'English' },
  ];
  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [profile, setProfile] = useState({ displayName: user?.displayName ?? '', phone: user?.phone ?? '', bio: user?.bio ?? '' });
  const [company, setCompany] = useState({ name: '', description: '' });
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    Promise.all([api.organizations(token), api.settings(token)])
      .then(([organizations, current]) => {
        if (!active) return;
        const first = organizations[0] ?? null;
        setOrganization(first);
        setCompany({ name: first?.name ?? '', description: first?.description ?? '' });
        setSettings(current);
      })
      .catch((cause) => { if (active) setMessage(cause instanceof Error ? cause.message : t('recruiter-settings-load-error')); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [token]);
  useEffect(() => {
    let active = true;
    const refreshOrganization = (event: Event) => {
      const type = (event as CustomEvent<{ type?: string }>).detail?.type;
      if (type !== 'organization.status.updated') return;
      void api.organizations(token).then((organizations) => {
        if (!active) return;
        const first = organizations[0] ?? null;
        setOrganization(first);
        setCompany({ name: first?.name ?? '', description: first?.description ?? '' });
      }).catch(() => undefined);
    };
    window.addEventListener('interview:realtime', refreshOrganization);
    return () => {
      active = false;
      window.removeEventListener('interview:realtime', refreshOrganization);
    };
  }, [token]);
  async function saveProfile() { try { await api.updateProfile(token, profile); setMessage(t('common-profile-saved')); } catch (cause) { setMessage(cause instanceof Error ? cause.message : t('common-profile-save-error')); } }
  async function saveCompany() {
    if (!organization) return;
    setBusy(true);
    try { setOrganization(await api.updateOrganization(token, organization.id, company)); setMessage(t('recruiter-company-saved')); }
    catch (cause) { setMessage(cause instanceof Error ? cause.message : t('recruiter-company-save-error')); }
    finally { setBusy(false); }
  }
  async function createCompany() {
    setBusy(true);
    try {
      const created = await api.createOrganization(token, company);
      setOrganization(created);
      setMessage(t('recruiter-company-created'));
    } catch (cause) { setMessage(cause instanceof Error ? cause.message : t('recruiter-company-create-error')); }
    finally { setBusy(false); }
  }
  async function toggleNotifications() {
    if (!settings) return;
    try { setSettings(await api.updateSettings(token, { notificationsEnabled: !settings.notificationsEnabled })); }
    catch (cause) { setMessage(cause instanceof Error ? cause.message : t('common-notifications-error')); }
  }
  if (loading) return <Typography color="text.secondary">{t('web-ui-177')}</Typography>;
  return <Stack spacing={2.5}>
    <Box><Typography variant="h4" fontWeight={850}>{t('web-ui-008')}</Typography><Typography color="text.secondary" sx={{ mt: .6 }}>{t('web-ui-178')}</Typography></Box>
    {message && <Alert severity={message.startsWith(t('common-error-prefix')) || message.startsWith('Request failed') ? 'error' : 'info'}>{message}</Alert>}
    <Card sx={{ border: '1px solid ' + border, boxShadow: 'none' }}>
      <Tabs value={tab} onChange={(_, value) => setTab(value)} variant="scrollable" scrollButtons="auto" allowScrollButtonsMobile sx={{ px: { xs: 1, sm: 2 }, maxWidth: '100%' }}>
        <Tab label={t('web-ui-112')} /><Tab label={t('web-ui-179')} /><Tab label={t('web-ui-114')} /><Tab label={t('web-ui-113')} />
      </Tabs>
      <Divider />
      <CardContent sx={{ p: 3 }}>
        {tab === 0 && <Stack spacing={2} maxWidth={620}>
          <TextField label={t('web-ui-115')} value={profile.displayName} onChange={(event) => setProfile({ ...profile, displayName: event.target.value })} />
          <TextField label={t('web-ui-180')} value={profile.phone} onChange={(event) => setProfile({ ...profile, phone: event.target.value })} />
          <TextField label={t('web-ui-013')} value={user?.email ?? ''} disabled />
          <TextField label={t('web-ui-116')} multiline minRows={3} value={profile.bio} onChange={(event) => setProfile({ ...profile, bio: event.target.value })} />
          <Button variant="contained" onClick={saveProfile} sx={{ alignSelf: 'flex-start', bgcolor: primary }}>{t('web-ui-181')}</Button>
        </Stack>}
        {tab === 1 && <Stack spacing={2} maxWidth={620}>
          {!organization && <Alert severity="info">{t('recruiter-company-setup-note')}</Alert>}
          <TextField label={t('web-ui-183')} value={company.name} onChange={(event) => setCompany({ ...company, name: event.target.value })} />
          <TextField label={t('web-ui-184')} multiline minRows={4} value={company.description} onChange={(event) => setCompany({ ...company, description: event.target.value })} />
          {organization && <Typography variant="caption" color="text.secondary">{t('web-ui-185')} {organization.status === 'VERIFIED' ? t('web-ui-090') : organization.status === 'SUSPENDED' ? t('web-ui-091') : t('web-ui-061')}</Typography>}
          <Button variant="contained" disabled={busy || company.name.trim().length < 2} onClick={() => void (organization ? saveCompany() : createCompany())} sx={{ alignSelf: 'flex-start', bgcolor: primary }}>
            {busy ? t('web-extra-ui-015') : organization ? t('web-extra-ui-039') : t('web-extra-ui-040')}</Button>
        </Stack>}
        {tab === 2 && <Stack spacing={1.5} maxWidth={620}>
          <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'center' }} gap={1}>
            <Typography>{t('web-ui-186')}</Typography>
            <Button disabled={!settings} variant={settings?.notificationsEnabled ? 'contained' : 'outlined'} onClick={() => void toggleNotifications()} sx={{ bgcolor: settings?.notificationsEnabled ? primary : undefined }}>{settings?.notificationsEnabled ? t('web-extra-ui-023') : t('web-extra-ui-024')}</Button>
          </Stack>
        </Stack>}
        {tab === 3 && <Stack spacing={2} maxWidth={620}>
          <Typography color="text.secondary">{t('web-ui-187')}</Typography>
          <Select value={locale} onChange={(event) => setLocale(event.target.value)}>{availableLocales.map((item) => <MenuItem key={item.locale} value={item.locale}>{item.locale === 'vi' ? t('web-ui-120') : item.locale === 'en' ? t('web-ui-121') : item.name}</MenuItem>)}</Select>
        </Stack>}
      </CardContent>
    </Card>
  </Stack>;
}
