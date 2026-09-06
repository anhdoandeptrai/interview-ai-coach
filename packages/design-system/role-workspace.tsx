import type { ReactNode } from 'react';
import { Alert, Avatar, Box, Button, Card, CircularProgress, Divider, IconButton, Stack, Typography } from '@mui/material';

export const workspaceTokens = {
  plum: '#351329',
  pink: '#C93468',
  border: '#E9DDE4',
  ink: '#2A1723',
  background: '#FFF9FB',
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
    <Box component="aside" sx={{ width: { xs: 72, sm: 246 }, bgcolor: workspaceTokens.plum, color: '#fff', flexShrink: 0, display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <Box sx={{ px: { xs: 1.2, sm: 2.5 }, py: 2.4, display: { xs: 'none', sm: 'block' } }}><WorkspaceLogo /></Box>
      <Box sx={{ display: { xs: 'block', sm: 'none' }, p: 2 }}><WorkspaceLogo compact /></Box>
      <Divider sx={{ borderColor: 'rgba(255,255,255,.12)' }} />
      <Stack component="nav" spacing={.7} sx={{ p: { xs: 1, sm: 1.7 }, flex: 1 }}>
        {items.map(item => <Button key={item.id} onClick={() => onNavigate(item.id)} startIcon={item.icon} sx={{ justifyContent: { xs: 'center', sm: 'flex-start' }, minHeight: 46, px: { xs: 0, sm: 1.6 }, borderRadius: 1.5, color: active === item.id ? '#fff' : 'rgba(255,255,255,.68)', bgcolor: active === item.id ? '#B93868' : 'transparent', '&:hover': { bgcolor: 'rgba(255,255,255,.1)' }, '& .MuiButton-startIcon': { mr: { xs: 0, sm: 1.2 } } }}><Box sx={{ display: { xs: 'none', sm: 'block' }, fontSize: 14 }}>{item.label}</Box></Button>)}
      </Stack>
      <Box sx={{ p: { xs: 1, sm: 2 }, borderTop: '1px solid rgba(255,255,255,.12)' }}><Button fullWidth onClick={onLogout} sx={{ justifyContent: { xs: 'center', sm: 'flex-start' }, color: 'rgba(255,255,255,.7)' }}><Box sx={{ display: { xs: 'none', sm: 'block' } }}>↪&nbsp; Đăng xuất</Box><Box sx={{ display: { xs: 'block', sm: 'none' } }}>↪</Box></Button></Box>
    </Box>
    <Box sx={{ flex: 1, minWidth: 0 }}>
      <Box component="header" sx={{ height: 74, px: { xs: 2, md: 4 }, bgcolor: '#fff', borderBottom: '1px solid ' + workspaceTokens.border, display: 'flex', alignItems: 'center', position: 'sticky', top: 0, zIndex: 10 }}>
        <Typography sx={{ fontWeight: 850, fontSize: 20, flex: 1 }}>{title}</Typography><IconButton aria-label="notifications">•</IconButton><Divider orientation="vertical" flexItem sx={{ mx: 1.5, my: 2 }} />
        <Stack direction="row" spacing={1.2} alignItems="center"><Avatar sx={{ width: 35, height: 35, bgcolor: '#F5D7E4', color: workspaceTokens.pink, fontWeight: 800 }}>{user?.displayName?.slice(0, 1) ?? 'U'}</Avatar><Box sx={{ display: { xs: 'none', sm: 'block' } }}><Typography fontWeight={750} fontSize={13}>{user?.displayName ?? 'Workspace user'}</Typography><Typography variant="caption" color="text.secondary">{roleLabel}</Typography></Box></Stack>
      </Box>
      <Box component="main" sx={{ p: { xs: 2, md: 4 }, maxWidth: 1500, mx: 'auto' }}>{children}</Box>
    </Box>
  </Box>;
}

export function WorkspaceKpi({ icon, label, value, trend, color }: { icon: ReactNode; label: string; value: string | number; trend: string; color: string }) {
  return <Card sx={{ border: '1px solid ' + workspaceTokens.border, boxShadow: 'none', borderRadius: 2 }}><Box sx={{ p: 2.3 }}><Stack direction="row" justifyContent="space-between" alignItems="flex-start"><Box sx={{ width: 42, height: 42, display: 'grid', placeItems: 'center', borderRadius: 1.5, bgcolor: color, color: workspaceTokens.plum }}>{icon}</Box></Stack><Typography color="text.secondary" variant="body2" sx={{ mt: 2 }}>{label}</Typography><Typography sx={{ fontSize: 28, fontWeight: 850, mt: .4 }}>{value}</Typography><Typography variant="caption" sx={{ color: '#2F9A69', fontWeight: 750 }}>{trend}</Typography></Box></Card>;
}

export function WorkspaceLoading() { return <Box sx={{ py: 8, display: 'grid', placeItems: 'center' }}><CircularProgress sx={{ color: workspaceTokens.pink }} /></Box>; }
export function WorkspaceError({ message }: { message: string }) { return <Alert severity="error">{message}</Alert>; }
