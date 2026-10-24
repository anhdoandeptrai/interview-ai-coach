import type { ReactNode } from 'react';
import { Alert, Avatar, Box, Button, Card, CircularProgress, Divider, IconButton, Stack, Typography } from '@mui/material';
import { UefLogoMark, uefLogoPath } from './web-brand';

export const workspaceTokens = {
  navy: '#0B1D3A',
  primary: '#2563EB',
  primaryHover: '#1D4ED8',
  primarySoft: '#EFF6FF',
  primaryTint: '#DBEAFE',
  tertiarySoft: '#E0F2FE',
  border: '#D8E2F0',
  ink: '#0F172A',
  background: '#F4F8FF',
  surface: '#FFFFFF',
  navSurface: '#F1F6FC',
  muted: '#475569',
  success: '#24754C',
  successSoft: '#E4F6ED',
  warning: '#976019',
  warningSoft: '#FFF0D9',
  danger: '#B42318',
  dangerSoft: '#FEF2F2',
};

export type WorkspaceNavItem = { id: string; label: string; icon: ReactNode };

export function WorkspaceLogo({ compact = false }: { compact?: boolean }) {
  return compact ? <UefLogoMark height={32} background="transparent" /> : (
    <Stack spacing={0.75} alignItems="center" sx={{ minWidth: 0 }}>
      <UefLogoMark height={105} src={uefLogoPath} background="transparent" />
      <Typography sx={{ color: workspaceTokens.navy, fontWeight: 850, lineHeight: 1.15, fontSize: 12.5, whiteSpace: 'nowrap' }}>UEF Coach AI</Typography>
    </Stack>
  );
}

export function WorkspaceShell({ items, active, title, user, roleLabel, logoutLabel, fallbackUserLabel, onNavigate, onLogout, toolbar, children }: {
  items: WorkspaceNavItem[];
  active: string;
  title: string;
  user?: { displayName?: string } | null;
  roleLabel: string;
  logoutLabel: string;
  fallbackUserLabel: string;
  onNavigate: (id: string) => void;
  onLogout: () => void;
  toolbar?: ReactNode;
  children: ReactNode;
}) {
  return <Box sx={{ minHeight: '100vh', display: 'flex', bgcolor: workspaceTokens.background, color: workspaceTokens.ink }}>
    <Box component="aside" sx={{ width: { xs: 64, sm: 248 }, bgcolor: workspaceTokens.navSurface, color: workspaceTokens.ink, borderRight: '1px solid ' + workspaceTokens.border, flexShrink: 0, display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <Box sx={{ px: { xs: 1.2, sm: 2 }, py: 2.1, display: { xs: 'none', sm: 'block' } }}><WorkspaceLogo /></Box>
      <Box sx={{ display: { xs: 'block', sm: 'none' }, p: 1.1, textAlign: 'center' }}><WorkspaceLogo compact /></Box>
      <Divider sx={{ borderColor: workspaceTokens.border }} />
      <Stack component="nav" spacing={.7} sx={{ p: { xs: 1, sm: 1.25 }, flex: 1 }}>
        {items.map(item => <Button key={item.id} aria-label={item.label} aria-current={active === item.id ? 'page' : undefined} title={item.label} onClick={() => onNavigate(item.id)} startIcon={item.icon} sx={{ justifyContent: { xs: 'center', sm: 'flex-start' }, minHeight: 46, px: { xs: 0, sm: 1.25 }, borderRadius: 1.5, color: active === item.id ? '#fff' : workspaceTokens.muted, bgcolor: active === item.id ? workspaceTokens.primary : 'transparent', '&:hover': { bgcolor: active === item.id ? workspaceTokens.primaryHover : workspaceTokens.primarySoft }, '& .MuiButton-startIcon': { mr: { xs: 0, sm: .9 }, '& svg': { fontSize: 19 } } }}><Box sx={{ display: { xs: 'none', sm: 'block' }, fontSize: 13.5, fontWeight: active === item.id ? 750 : 550, whiteSpace: 'nowrap' }}>{item.label}</Box></Button>)}
      </Stack>
      <Box sx={{ p: { xs: 1, sm: 1.25 }, borderTop: '1px solid ' + workspaceTokens.border }}><Button fullWidth onClick={onLogout} aria-label={logoutLabel} sx={{ justifyContent: { xs: 'center', sm: 'flex-start' }, color: '#475569', fontSize: 12 }}><Box sx={{ display: { xs: 'none', sm: 'block' } }}>↪&nbsp; {logoutLabel}</Box><Box sx={{ display: { xs: 'block', sm: 'none' } }}>↪</Box></Button></Box>
    </Box>
    <Box sx={{ flex: 1, minWidth: 0 }}>
      <Box component="header" sx={{ minHeight: 68, px: { xs: 1.5, md: 3 }, py: 1, bgcolor: workspaceTokens.surface, borderBottom: '1px solid ' + workspaceTokens.border, display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr) auto', sm: 'minmax(0, 1fr) auto 1px auto' }, gridTemplateRows: { xs: 'auto auto', sm: 'auto' }, alignItems: 'center', columnGap: { xs: 1, sm: 1.5 }, rowGap: .5, position: 'sticky', top: 0, zIndex: 10, minWidth: 0 }}>
        <Typography sx={{ gridColumn: { xs: '1 / -1', sm: 'auto' }, gridRow: { xs: 1, sm: 'auto' }, fontWeight: 800, fontSize: { xs: 15, sm: 17 }, lineHeight: 1.25, minWidth: 0, overflowWrap: 'anywhere' }}>{title}</Typography>
        <Box sx={{ gridColumn: { xs: 1, sm: 'auto' }, gridRow: { xs: 2, sm: 'auto' }, justifySelf: { xs: 'start', sm: 'auto' }, minWidth: 0 }}>{toolbar}</Box>
        <Divider orientation="vertical" flexItem sx={{ display: { xs: 'none', sm: 'block' }, mx: .3, my: 1.4 }} />
        <Stack direction="row" spacing={.8} alignItems="center" sx={{ gridColumn: { xs: 2, sm: 'auto' }, gridRow: { xs: 2, sm: 'auto' }, justifySelf: 'end', minWidth: 0 }}><Avatar sx={{ width: 36, height: 36, bgcolor: workspaceTokens.primaryTint, color: workspaceTokens.navy, fontWeight: 800, fontSize: 13 }}>{user?.displayName?.slice(0, 1) ?? 'U'}</Avatar><Box sx={{ display: { xs: 'none', sm: 'block' }, minWidth: 0 }}><Typography fontWeight={750} fontSize={12.5} noWrap>{user?.displayName ?? fallbackUserLabel}</Typography><Typography variant="caption" sx={{ color: workspaceTokens.muted, fontSize: 11.5 }} noWrap>{roleLabel}</Typography></Box></Stack>
      </Box>
      <Box component="main" sx={{ p: { xs: 1.5, sm: 2, md: 3 }, width: '100%', maxWidth: 1540, minWidth: 0, mx: 'auto' }}>{children}</Box>
    </Box>
  </Box>;
}

export function WorkspaceKpi({ icon, label, value, trend, color }: { icon: ReactNode; label: string; value: string | number; trend: string; color: string }) {
  return <Card sx={{ border: '1px solid ' + workspaceTokens.border, boxShadow: 'none', borderRadius: 1.8 }}><Box sx={{ p: 2, position: 'relative' }}><Box sx={{ position: 'absolute', top: 14, right: 14, width: 34, height: 34, display: 'grid', placeItems: 'center', borderRadius: 1.2, bgcolor: color, color: workspaceTokens.navy }}>{icon}</Box><Typography color="text.secondary" variant="caption" sx={{ display: 'block', pr: 4 }}>{label}</Typography><Typography sx={{ fontSize: 26, fontWeight: 850, mt: .8 }}>{value}</Typography><Typography variant="caption" sx={{ color: workspaceTokens.success, fontWeight: 700, fontSize: 10.5 }}>{trend}</Typography></Box></Card>;
}

export function WorkspaceLoading() { return <Box sx={{ py: 8, display: 'grid', placeItems: 'center' }}><CircularProgress sx={{ color: workspaceTokens.primary }} /></Box>; }
export function WorkspaceError({ message }: { message: string }) { return <Alert severity="error">{message}</Alert>; }
