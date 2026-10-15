import type { ReactNode } from 'react';
import { Alert, Avatar, Box, Button, Card, CircularProgress, Divider, IconButton, Stack, Typography } from '@mui/material';
import { UefLogoMark, uefLogoPath } from './web-brand';

export const workspaceTokens = {
  navy: '#0B1D3A',
  primary: '#2563EB',
  border: '#D8E2F0',
  ink: '#0F172A',
  background: '#F4F8FF',
  surface: '#FFFFFF',
  muted: '#475569',
};

export type WorkspaceNavItem = { id: string; label: string; icon: ReactNode };

export function WorkspaceLogo({ compact = false }: { compact?: boolean }) {
  return compact ? (
    <UefLogoMark height={38} />
  ) : (
    <Stack direction="row" spacing={1} alignItems="center">
      <Box sx={{ p: 0.35, bgcolor: '#fff', borderRadius: 1.2, flexShrink: 0 }}>
        <Box component="img" src={uefLogoPath} alt="Logo UEF" sx={{ display: 'block', width: 76, height: 53, objectFit: 'contain' }} />
      </Box>
      <Typography sx={{ color: '#fff', fontWeight: 850, lineHeight: 1.1, fontSize: 13 }}>UEF Coach AI</Typography>
    </Stack>
  );
}

export function WorkspaceShell({ items, active, title, user, roleLabel, onNavigate, onLogout, children }: {
  items: WorkspaceNavItem[];
  active: string;
  title: string;
  user?: { displayName?: string } | null;
  roleLabel: string;
  onNavigate: (id: string) => void;
  onLogout: () => void;
  children: ReactNode;
}) {
  return <Box sx={{ minHeight: '100vh', display: 'flex', bgcolor: workspaceTokens.background, color: workspaceTokens.ink }}>
    <Box component="aside" sx={{ width: { xs: 72, sm: 220 }, bgcolor: workspaceTokens.navy, color: '#fff', flexShrink: 0, display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <Box sx={{ px: { xs: 1.2, sm: 2 }, py: 2.1, display: { xs: 'none', sm: 'block' } }}><WorkspaceLogo /></Box>
      <Box sx={{ display: { xs: 'block', sm: 'none' }, p: 2 }}><WorkspaceLogo compact /></Box>
      <Divider sx={{ borderColor: 'rgba(255,255,255,.12)' }} />
      <Stack component="nav" spacing={.7} sx={{ p: { xs: 1, sm: 1.25 }, flex: 1 }}>
        {items.map(item => <Button key={item.id} onClick={() => onNavigate(item.id)} startIcon={item.icon} sx={{ justifyContent: { xs: 'center', sm: 'flex-start' }, minHeight: 44, px: { xs: 0, sm: 1.25 }, borderRadius: 1.5, color: active === item.id ? '#fff' : 'rgba(255,255,255,.78)', bgcolor: active === item.id ? workspaceTokens.primary : 'transparent', '&:hover': { bgcolor: active === item.id ? '#1D4ED8' : 'rgba(255,255,255,.1)' }, '& .MuiButton-startIcon': { mr: { xs: 0, sm: .9 }, '& svg': { fontSize: 18 } } }}><Box sx={{ display: { xs: 'none', sm: 'block' }, fontSize: 12.5, fontWeight: active === item.id ? 750 : 550, whiteSpace: 'nowrap' }}>{item.label}</Box></Button>)}
      </Stack>
      <Box sx={{ p: { xs: 1, sm: 1.25 }, borderTop: '1px solid rgba(255,255,255,.12)' }}><Button fullWidth onClick={onLogout} sx={{ justifyContent: { xs: 'center', sm: 'flex-start' }, color: 'rgba(255,255,255,.7)', fontSize: 12 }}><Box sx={{ display: { xs: 'none', sm: 'block' } }}>↪&nbsp; Đăng xuất</Box><Box sx={{ display: { xs: 'block', sm: 'none' } }}>↪</Box></Button></Box>
    </Box>
    <Box sx={{ flex: 1, minWidth: 0 }}>
      <Box component="header" sx={{ height: 64, px: { xs: 2, md: 3 }, bgcolor: workspaceTokens.surface, borderBottom: '1px solid ' + workspaceTokens.border, display: 'flex', alignItems: 'center', position: 'sticky', top: 0, zIndex: 10 }}>
        <Typography sx={{ fontWeight: 800, fontSize: 16, flex: 1 }}>{title}</Typography><Button size="small" sx={{ color: workspaceTokens.muted, minWidth: 0, px: 1, fontSize: 11 }}>VI · Tiếng Việt⌄</Button><IconButton aria-label="notifications" size="small" sx={{ color: workspaceTokens.ink, mx: .4, position: 'relative' }}><Box component="span" sx={{ display: 'block', width: 12, height: 13, border: '1.5px solid currentColor', borderRadius: '8px 8px 3px 3px', position: 'relative', '&::after': { content: '""', position: 'absolute', width: 4, height: 2, bgcolor: 'currentColor', borderRadius: 2, left: 2.5, bottom: -4 } }} /><Box component="span" sx={{ position: 'absolute', top: 4, right: 3, width: 5, height: 5, borderRadius: '50%', bgcolor: workspaceTokens.primary }} /></IconButton><Divider orientation="vertical" flexItem sx={{ mx: 1, my: 1.4 }} />
        <Stack direction="row" spacing={.8} alignItems="center"><Avatar sx={{ width: 34, height: 34, bgcolor: '#DBEAFE', color: workspaceTokens.navy, fontWeight: 800, fontSize: 12 }}>{user?.displayName?.slice(0, 1) ?? 'U'}</Avatar><Box sx={{ display: { xs: 'none', sm: 'block' } }}><Typography fontWeight={750} fontSize={11.5}>{user?.displayName ?? 'Workspace user'}</Typography><Typography variant="caption" sx={{ color: workspaceTokens.muted, fontSize: 10.5 }}>{roleLabel}</Typography></Box></Stack>
      </Box>
      <Box component="main" sx={{ p: { xs: 2, md: 3 }, maxWidth: 1540, mx: 'auto' }}>{children}</Box>
    </Box>
  </Box>;
}

export function WorkspaceKpi({ icon, label, value, trend, color }: { icon: ReactNode; label: string; value: string | number; trend: string; color: string }) {
  return <Card sx={{ border: '1px solid ' + workspaceTokens.border, boxShadow: 'none', borderRadius: 1.8 }}><Box sx={{ p: 2, position: 'relative' }}><Box sx={{ position: 'absolute', top: 14, right: 14, width: 34, height: 34, display: 'grid', placeItems: 'center', borderRadius: 1.2, bgcolor: color, color: workspaceTokens.navy }}>{icon}</Box><Typography color="text.secondary" variant="caption" sx={{ display: 'block', pr: 4 }}>{label}</Typography><Typography sx={{ fontSize: 26, fontWeight: 850, mt: .8 }}>{value}</Typography><Typography variant="caption" sx={{ color: '#2F9A69', fontWeight: 700, fontSize: 10.5 }}>{trend}</Typography></Box></Card>;
}

export function WorkspaceLoading() { return <Box sx={{ py: 8, display: 'grid', placeItems: 'center' }}><CircularProgress sx={{ color: workspaceTokens.primary }} /></Box>; }
export function WorkspaceError({ message }: { message: string }) { return <Alert severity="error">{message}</Alert>; }
