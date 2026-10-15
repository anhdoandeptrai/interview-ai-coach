import { useEffect, useRef, useState } from 'react';
import { Alert, Box, Button, Card, CardContent, Divider, MenuItem, Paper, Select, Stack, Tab, Tabs, TextField, Typography } from '@mui/material';
import { FileUploadOutlined, LanguageOutlined } from '@mui/icons-material';
import * as XLSX from 'xlsx';
import type { UserProfile, UserSettings } from '@interview/contracts';
import { api } from '../../infrastructure/apiClient';
import { useTranslation } from '../../i18n';
import { workspaceTokens } from '@interview/design-system';

const { primary, border } = workspaceTokens;
const kebabCase = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;

export function Settings({ token, user }: { token: string; user: UserProfile | null }) {
  const { setLocale } = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);
  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [tab, setTab] = useState(0);
  const [profile, setProfile] = useState({ displayName: user?.displayName ?? '', phone: user?.phone ?? '', bio: user?.bio ?? '' });
  const [message, setMessage] = useState('');
  useEffect(() => { api.settings(token).then(setSettings).catch(() => undefined); }, [token]);
  async function saveProfile() { try { await api.updateProfile(token, profile); setMessage('Đã lưu hồ sơ.'); } catch (cause) { setMessage(cause instanceof Error ? cause.message : 'Không thể lưu hồ sơ.'); } }
  async function toggle(field: 'notificationsEnabled' | 'publicEmail' | 'publicBio' | 'publicCv', value: boolean) { if (!settings) return; setSettings(await api.updateSettings(token, { [field]: value })); }
  async function importCatalog(file: File) {
    try {
      let rows: Record<string, unknown>[];
      if (file.name.toLowerCase().endsWith('.json')) {
        const parsed = JSON.parse(await file.text()) as { entries?: Record<string, string> } | Record<string, string>;
        const entries = 'entries' in parsed && parsed.entries ? parsed.entries : parsed;
        rows = Object.entries(entries).map(([key, value]) => ({ key, vi: value }));
      } else {
        const buffer = await file.arrayBuffer();
        const workbook = XLSX.read(buffer, { type: 'array' });
        const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
        if (!firstSheet) throw new Error('File không có sheet dữ liệu.');
        rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet, { defval: '' });
      }
      const entries: Record<string, string> = {};
      const issues: string[] = [];
      rows.forEach((row, index) => {
        const line = index + 2;
        const key = String(row.key ?? '').trim();
        const value = String(row.vi ?? row.en ?? '').trim();
        if (!key) { issues.push(`Dòng ${line}: thiếu key`); return; }
        if (!kebabCase.test(key)) { issues.push(`Dòng ${line}: key "${key}" không đúng kebab-case`); return; }
        if (!value) { issues.push(`Dòng ${line}: thiếu nội dung vi/en`); return; }
        entries[key] = value;
      });
      if (!Object.keys(entries).length) throw new Error(`Không có entry hợp lệ. ${issues.slice(0, 5).join('; ')}`);
      await api.importTranslationCatalog(token, { locale: 'vi', name: 'Tiếng Việt', entries, sourceFile: file.name });
      setLocale('vi');
      setMessage(`Đã import ${Object.keys(entries).length} translation keys.${issues.length ? ` Bỏ qua ${issues.length} dòng lỗi: ${issues.slice(0, 3).join('; ')}` : ''}`);
    } catch (cause) { setMessage(cause instanceof Error ? cause.message : 'Không thể import catalog.'); }
  }
  return <Stack spacing={2.5}><Box><Typography variant="h4" fontWeight={850}>Cài đặt</Typography><Typography color="text.secondary" sx={{ mt: .6 }}>Quản lý tài khoản, ngôn ngữ và quyền riêng tư của trường.</Typography></Box>{message && <Alert severity="info">{message}</Alert>}<Card sx={{ border: '1px solid ' + border, boxShadow: 'none' }}><Tabs value={tab} onChange={(_, value) => setTab(value)} sx={{ px: 2 }}><Tab label="Tài khoản" /><Tab label="Ngôn ngữ" /><Tab label="Quyền riêng tư" /></Tabs><Divider /><CardContent sx={{ p: 3 }}>{tab === 0 && <Stack spacing={2} maxWidth={600}><TextField label="Tên hiển thị" value={profile.displayName} onChange={(event) => setProfile({ ...profile, displayName: event.target.value })} /><TextField label="Email" value={user?.email ?? ''} disabled /><TextField label="Giới thiệu" multiline minRows={3} value={profile.bio} onChange={(event) => setProfile({ ...profile, bio: event.target.value })} /><Button variant="contained" onClick={saveProfile} sx={{ alignSelf: 'flex-start', bgcolor: primary }}>Lưu thay đổi</Button></Stack>}{tab === 1 && <Stack spacing={2}><Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" gap={2}><Box><Typography fontWeight={800}>Ngôn ngữ hệ thống</Typography><Typography variant="body2" color="text.secondary">Catalog mới sẽ được lưu theo version và có English fallback.</Typography></Box><Select size="small" defaultValue="vi" onChange={(event) => setLocale(event.target.value)} sx={{ minWidth: 160 }}><MenuItem value="vi">Tiếng Việt</MenuItem><MenuItem value="en">English</MenuItem></Select></Stack><Paper variant="outlined" sx={{ p: 2, bgcolor: '#F4F8FF' }}><Stack direction="row" spacing={1.4} alignItems="center"><LanguageOutlined sx={{ color: primary }} /><Box><Typography fontWeight={700}>Translation catalog</Typography><Typography variant="caption" color="text.secondary">File Excel cần cột key và vi/en. Dòng lỗi sẽ được báo rõ.</Typography></Box><Button sx={{ ml: 'auto', color: primary }} onClick={() => inputRef.current?.click()} startIcon={<FileUploadOutlined />}>Import</Button><input ref={inputRef} hidden type="file" accept=".xlsx,.xls,.json" onChange={(event) => { const file = event.target.files?.[0]; if (file) void importCatalog(file); event.target.value = ''; }} /></Stack></Paper></Stack>}{tab === 2 && <Stack spacing={1.5}>{[['notificationsEnabled', 'Thông báo hệ thống'], ['publicEmail', 'Hiển thị email người học'], ['publicBio', 'Hiển thị giới thiệu'], ['publicCv', 'Cho phép recruiter xem CV']].map(([key, label]) => { const field = key as 'notificationsEnabled' | 'publicEmail' | 'publicBio' | 'publicCv'; const enabled = Boolean(settings?.[field]); return <Stack key={field} direction="row" justifyContent="space-between" alignItems="center" sx={{ p: 1.5, border: '1px solid ' + border, borderRadius: 1.5 }}><Typography>{label}</Typography><Button size="small" variant={enabled ? 'contained' : 'outlined'} onClick={() => toggle(field, !enabled)} sx={{ bgcolor: enabled ? primary : undefined }}>{enabled ? 'Bật' : 'Tắt'}</Button></Stack>; })}</Stack>}</CardContent></Card></Stack>;
}
