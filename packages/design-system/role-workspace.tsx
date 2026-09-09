import type { ReactNode } from 'react';
import { Alert, Avatar, Box, Button, Card, CircularProgress, Divider, IconButton, Stack, Typography } from '@mui/material';

export const workspaceTokens = {
  plum: '#351329',
  pink: '#C93468',
  border: '#E9DDE4',
  ink: '#2A1723',
  background: '#FFF9FB',
  surface: '#FFFFFF',
  muted: '#7B6872',
};

export type WorkspaceNavItem = { id: string; label: string; icon: ReactNode };

export function WorkspaceLogo({ compact = false }: { compact?: boolean }) {
  return <Stack direction="row" spacing={1.1} alignItems="center">
    <Box component="img" src="/brand/logo-icon.png" alt="" sx={{ width: compact ? 38 : 42, height: compact ? 38 : 42, objectFit: 'contain' }} />
    {!compact && <Box><Typography sx={{ color: '#fff', fontWeight: 850, lineHeight: 1.05, fontSize: 17 }}>Interview</Typography><Typography sx={{ color: '#F4A4BE', fontWeight: 850, lineHeight: 1.05, fontSize: 17 }}>AI Coach</Typography></Box>}
  </Stack>;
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
    <Box component="aside" sx={{ width: { xs: 72, sm: 188 }, bgcolor: workspaceTokens.plum, color: '#fff', flexShrink: 0, display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <Box sx={{ px: { xs: 1.2, sm: 2 }, py: 2.1, display: { xs: 'none', sm: 'block' } }}><WorkspaceLogo /></Box>
      <Box sx={{ display: { xs: 'block', sm: 'none' }, p: 2 }}><WorkspaceLogo compact /></Box>
      <Divider sx={{ borderColor: 'rgba(255,255,255,.12)' }} />
      <Stack component="nav" spacing={.7} sx={{ p: { xs: 1, sm: 1.25 }, flex: 1 }}>
        {items.map(item => <Button key={item.id} onClick={() => onNavigate(item.id)} startIcon={item.icon} sx={{ justifyContent: { xs: 'center', sm: 'flex-start' }, minHeight: 40, px: { xs: 0, sm: 1.25 }, borderRadius: 1.3, color: active === item.id ? '#fff' : 'rgba(255,255,255,.7)', bgcolor: active === item.id ? '#B93868' : 'transparent', '&:hover': { bgcolor: 'rgba(255,255,255,.1)' }, '& .MuiButton-startIcon': { mr: { xs: 0, sm: .9 }, '& svg': { fontSize: 17 } } }}><Box sx={{ display: { xs: 'none', sm: 'block' }, fontSize: 12.5, fontWeight: active === item.id ? 750 : 550, whiteSpace: 'nowrap' }}>{item.label}</Box></Button>)}
      </Stack>
      <Box sx={{ p: { xs: 1, sm: 1.25 }, borderTop: '1px solid rgba(255,255,255,.12)' }}><Button fullWidth onClick={onLogout} sx={{ justifyContent: { xs: 'center', sm: 'flex-start' }, color: 'rgba(255,255,255,.7)', fontSize: 12 }}><Box sx={{ display: { xs: 'none', sm: 'block' } }}>↪&nbsp; Đăng xuất</Box><Box sx={{ display: { xs: 'block', sm: 'none' } }}>↪</Box></Button></Box>
    </Box>
    <Box sx={{ flex: 1, minWidth: 0 }}>
      <Box component="header" sx={{ height: 58, px: { xs: 2, md: 3 }, bgcolor: '#fff', borderBottom: '1px solid ' + workspaceTokens.border, display: 'flex', alignItems: 'center', position: 'sticky', top: 0, zIndex: 10 }}>
        <Typography sx={{ fontWeight: 800, fontSize: 15, flex: 1 }}>{title}</Typography><Button size="small" sx={{ color: workspaceTokens.muted, minWidth: 0, px: 1, fontSize: 11 }}>🇻🇳&nbsp; Tiếng Việt⌄</Button><IconButton aria-label="notifications" size="small" sx={{ color: workspaceTokens.ink, mx: .4, position: 'relative' }}><Box component="span" sx={{ display: 'block', width: 12, height: 13, border: '1.5px solid currentColor', borderRadius: '8px 8px 3px 3px', position: 'relative', '&::after': { content: '""', position: 'absolute', width: 4, height: 2, bgcolor: 'currentColor', borderRadius: 2, left: 2.5, bottom: -4 } }} /><Box component="span" sx={{ position: 'absolute', top: 4, right: 3, width: 5, height: 5, borderRadius: '50%', bgcolor: workspaceTokens.pink }} /></IconButton><Typography sx={{ color: workspaceTokens.muted, fontSize: 17, mx: .5 }}>☼</Typography><Divider orientation="vertical" flexItem sx={{ mx: 1, my: 1.4 }} />
        <Stack direction="row" spacing={.8} alignItems="center"><Avatar sx={{ width: 30, height: 30, bgcolor: '#F5D7E4', color: workspaceTokens.pink, fontWeight: 800, fontSize: 12 }}>{user?.displayName?.slice(0, 1) ?? 'U'}</Avatar><Box sx={{ display: { xs: 'none', sm: 'block' } }}><Typography fontWeight={750} fontSize={11.5}>{user?.displayName ?? 'Workspace user'}</Typography><Typography variant="caption" sx={{ color: workspaceTokens.muted, fontSize: 10.5 }}>{roleLabel}</Typography></Box><Typography sx={{ color: workspaceTokens.muted, fontSize: 12 }}>⌄</Typography></Stack>
      </Box>
      <Box component="main" sx={{ p: { xs: 2, md: 2.5 }, maxWidth: 1540, mx: 'auto' }}>{children}</Box>
    </Box>
  </Box>;
}

export function WorkspaceKpi({ icon, label, value, trend, color }: { icon: ReactNode; label: string; value: string | number; trend: string; color: string }) {
  return <Card sx={{ border: '1px solid ' + workspaceTokens.border, boxShadow: 'none', borderRadius: 1.6 }}><Box sx={{ p: 1.7, position: 'relative' }}><Box sx={{ position: 'absolute', top: 14, right: 14, width: 30, height: 30, display: 'grid', placeItems: 'center', borderRadius: 1, bgcolor: color, color: workspaceTokens.plum }}>{icon}</Box><Typography color="text.secondary" variant="caption" sx={{ display: 'block', pr: 4 }}>{label}</Typography><Typography sx={{ fontSize: 25, fontWeight: 850, mt: .8 }}>{value}</Typography><Typography variant="caption" sx={{ color: '#2F9A69', fontWeight: 700, fontSize: 10.5 }}>{trend}</Typography></Box></Card>;
}

export function WorkspaceLoading() { return <Box sx={{ py: 8, display: 'grid', placeItems: 'center' }}><CircularProgress sx={{ color: workspaceTokens.pink }} /></Box>; }
export function WorkspaceError({ message }: { message: string }) { return <Alert severity="error">{message}</Alert>; }
