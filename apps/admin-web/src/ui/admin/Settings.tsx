import { useEffect, useRef, useState } from 'react';
import { Alert, Box, Button, Card, CardContent, Divider, MenuItem, Paper, Select, Stack, Tab, Tabs, TextField, Typography } from '@mui/material';
import { FileUploadOutlined, LanguageOutlined } from '@mui/icons-material';
import type { UserProfile, UserSettings } from '@interview/contracts';
import { api } from '../../infrastructure/apiClient';
import { useTranslation } from '../../i18n';
import { workspaceTokens } from '@interview/design-system';

const { primary, border } = workspaceTokens;
const kebabCase = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;

export function Settings({ token, user }: { token: string; user: UserProfile | null }) {
  const { locale, setLocale, refreshCatalog, t } = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);
  const [settings, setSettings] = useState<UserSettings | null>(null);
  const availableLocales: Array<{ locale: string; name: string }> = [
    { locale: 'vi', name: 'Tiếng Việt' },
    { locale: 'en', name: 'English' },
  ];
  const [tab, setTab] = useState(0);
  const [profile, setProfile] = useState({ displayName: user?.displayName ?? '', phone: user?.phone ?? '', bio: user?.bio ?? '' });
  const [message, setMessage] = useState('');
  useEffect(() => { api.settings(token).then(setSettings).catch(() => undefined); }, [token]);
  async function saveProfile() { try { await api.updateProfile(token, profile); setMessage(t('common-profile-saved')); } catch (cause) { setMessage(cause instanceof Error ? cause.message : t('common-profile-save-error')); } }
  async function toggleNotifications() {
    if (!settings) return;
    try { setSettings(await api.updateSettings(token, { notificationsEnabled: !settings.notificationsEnabled })); setMessage(t('common-notifications-updated')); }
    catch (cause) { setMessage(cause instanceof Error ? cause.message : t('common-notifications-error')); }
  }
  async function importCatalog(file: File) {
    try {
      let rows: Record<string, unknown>[];
      if (file.name.toLowerCase().endsWith('.json')) {
        const parsed = JSON.parse(await file.text()) as { locale?: string; entries?: Record<string, string> } | Record<string, string>;
        if ('entries' in parsed && parsed.entries) {
          const localeColumn = 'locale' in parsed && parsed.locale ? parsed.locale : 'vi';
          rows = Object.entries(parsed.entries).map(([key, value]) => ({ key, [localeColumn]: value }));
        } else {
          rows = Object.entries(parsed).map(([key, value]) => ({ key, vi: value }));
        }
      } else {
        const XLSX = await import('xlsx');
        const buffer = await file.arrayBuffer();
        const workbook = XLSX.read(buffer, { type: 'array' });
        const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
        if (!firstSheet) throw new Error(t('admin-catalog-no-sheet'));
        rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet, { defval: '' });
      }
      const entriesByLocale: Record<string, Record<string, string>> = {};
      const issues: string[] = [];
      rows.forEach((row, index) => {
        const line = index + 2;
        const key = String(row.key ?? '').trim();
        if (!key) { issues.push(t('admin-catalog-missing-key', { line })); return; }
        if (!kebabCase.test(key)) { issues.push(t('admin-catalog-invalid-key', { line, key })); return; }
        let translated = false;
        for (const [column, rawValue] of Object.entries(row)) {
          const localeCode = column.trim().toLowerCase();
          if (localeCode === 'key' || !/^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/u.test(localeCode)) continue;
          const value = String(rawValue ?? '').trim();
          if (!value) continue;
          if (localeCode !== 'vi' && localeCode !== 'en') {
            issues.push(t('admin-catalog-unsupported-locale', { line, locale: localeCode }));
            continue;
          }
          (entriesByLocale[localeCode] ??= {})[key] = value;
          translated = true;
        }
        if (!translated) issues.push(t('admin-catalog-missing-translation', { line }));
      });
      const locales = Object.keys(entriesByLocale);
      if (!locales.length) throw new Error(t('admin-catalog-empty', { details: issues.slice(0, 5).join('; ') }));
      for (const catalogLocale of locales) {
        const name = catalogLocale === 'vi' ? 'Tiếng Việt' : catalogLocale === 'en' ? 'English' : catalogLocale;
        await api.importTranslationCatalog(token, { locale: catalogLocale, name, entries: entriesByLocale[catalogLocale], sourceFile: file.name });
      }
      if (locales.includes(locale)) refreshCatalog();
      const count = locales.reduce((sum, code) => sum + Object.keys(entriesByLocale[code]).length, 0);
      const warning = issues.length ? ` ${t('admin-catalog-skipped-rows', { count: issues.length, details: issues.slice(0, 3).join('; ') })}` : '';
      setMessage(t('admin-catalog-import-success', { count, locales: locales.join(', '), warning }));
    } catch (cause) { setMessage(cause instanceof Error ? cause.message : t('admin-catalog-import-error')); }
  }
  return <Stack spacing={2.5}><Box><Typography variant="h4" fontWeight={850}>{t('web-ui-008')}</Typography><Typography color="text.secondary" sx={{ mt: .6 }}>{t('web-ui-111')}</Typography></Box>{message && <Alert severity={message.startsWith(t('common-error-prefix')) || message.startsWith('Request failed') ? 'error' : 'success'}>{message}</Alert>}<Card sx={{ border: '1px solid ' + border, boxShadow: 'none', minWidth: 0 }}><Tabs value={tab} onChange={(_, value) => setTab(value)} variant="scrollable" scrollButtons="auto" allowScrollButtonsMobile sx={{ px: { xs: 1, sm: 2 }, maxWidth: '100%' }}><Tab label={t('web-ui-112')} /><Tab label={t('web-ui-113')} /><Tab label={t('web-ui-114')} /></Tabs><Divider /><CardContent sx={{ p: { xs: 2, sm: 3 } }}>{tab === 0 && <Stack spacing={2} maxWidth={600}><TextField label={t('web-ui-115')} value={profile.displayName} onChange={(event) => setProfile({ ...profile, displayName: event.target.value })} /><TextField label={t('web-ui-013')} value={user?.email ?? ''} disabled /><TextField label={t('web-ui-116')} multiline minRows={3} value={profile.bio} onChange={(event) => setProfile({ ...profile, bio: event.target.value })} /><Button variant="contained" onClick={saveProfile} sx={{ alignSelf: 'flex-start', bgcolor: primary }}>{t('web-ui-117')}</Button></Stack>}{tab === 1 && <Stack spacing={2}><Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" gap={2}><Box><Typography fontWeight={800}>{t('web-ui-118')}</Typography><Typography variant="body2" color="text.secondary">{t('web-ui-119')}</Typography></Box><Select size="small" value={locale} onChange={(event) => setLocale(event.target.value)} sx={{ minWidth: 160 }}>{availableLocales.map((item) => <MenuItem key={item.locale} value={item.locale}>{item.locale === 'vi' ? t('web-ui-120') : item.locale === 'en' ? t('web-ui-121') : item.name}</MenuItem>)}</Select></Stack><Paper variant="outlined" sx={{ p: { xs: 1.5, sm: 2 }, bgcolor: '#F4F8FF' }}><Stack direction={{ xs: 'column', md: 'row' }} spacing={1.4} alignItems={{ md: 'center' }}><LanguageOutlined sx={{ color: primary }} /><Box sx={{ minWidth: 0, flex: 1 }}><Typography fontWeight={700}>{t('web-ui-122')}</Typography><Typography variant="caption" color="text.secondary">{t('web-ui-123')}</Typography></Box><Button sx={{ color: primary, flexShrink: 0 }} onClick={() => inputRef.current?.click()} startIcon={<FileUploadOutlined />}>{t('web-ui-124')}</Button><input ref={inputRef} hidden type="file" accept=".xlsx,.xls,.csv,.json" onChange={(event) => { const file = event.target.files?.[0]; if (file) void importCatalog(file); event.target.value = ''; }} /></Stack></Paper></Stack>}{tab === 2 && <Stack spacing={1.5}><Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'center' }} gap={1}><Box><Typography fontWeight={700}>{t('web-ui-125')}</Typography><Typography variant="body2" color="text.secondary">{t('web-ui-126')}</Typography></Box><Button disabled={!settings} size="small" variant={settings?.notificationsEnabled ? 'contained' : 'outlined'} onClick={() => void toggleNotifications()} sx={{ bgcolor: settings?.notificationsEnabled ? primary : undefined }}>{settings?.notificationsEnabled ? t('web-extra-ui-023') : t('web-extra-ui-024')}</Button></Stack></Stack>}</CardContent></Card></Stack>;
}
