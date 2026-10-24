import type { ReactNode } from 'react';
import {
  Box,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Stack,
  Typography,
} from '@mui/material';
import { workspaceTokens } from './role-workspace';
import { UefLogoMark, uefLogoPath } from './web-brand';

export type WebNavItem = {
  id: string;
  label: string;
  icon: ReactNode;
  active?: boolean;
  onClick: () => void;
  ariaLabel?: string;
};

export function BrandLockup({ src = uefLogoPath, label = 'UEF', width = 260 }: { src?: string; label?: string; width?: number }) {
  return <Box component="img" src={src} alt={label} sx={{ width, maxWidth: '100%', height: 'auto', objectFit: 'contain' }} />;
}

export function WebAuthShell({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return <Box className="auth-shell" sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center', p: { xs: 2, sm: 3, md: 4 }, bgcolor: 'background.default' }}>
    <Card sx={{ width: '100%', maxWidth: 1080, overflow: 'hidden', borderRadius: { xs: 4, sm: 5 }, display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '0.9fr 1.1fr' }, minHeight: { sm: 610 } }}>
      <Box sx={{ display: { xs: 'none', sm: 'flex' }, position: 'relative', flexDirection: 'column', justifyContent: 'space-between', overflow: 'hidden', p: { sm: 4, md: 6 }, color: '#fff', background: `linear-gradient(145deg, ${workspaceTokens.navy} 0%, ${workspaceTokens.primaryHover} 58%, ${workspaceTokens.primary} 100%)` }}>
        <Box sx={{ position: 'relative', zIndex: 1 }}>
          <Stack direction="row" alignItems="center" spacing={1.25}>
            <UefLogoMark height={64} />
          <Box><Typography fontWeight={850} sx={{ lineHeight: 1 }}>UEF Coach</Typography><Typography fontWeight={850} sx={{ lineHeight: 1, color: workspaceTokens.primaryTint }}>AI</Typography></Box>
          </Stack>
          <Typography variant="h3" fontWeight={850} sx={{ mt: 11, maxWidth: 370, lineHeight: 1.05 }}>{title}</Typography>
          <Typography sx={{ mt: 2, maxWidth: 360, color: 'rgba(255,255,255,.76)', fontSize: 18 }}>{description}</Typography>
        </Box>
        <Box component="img" src={uefLogoPath} alt="" sx={{ position: 'absolute', width: 420, height: 'auto', right: -80, bottom: -100, opacity: .12, transform: 'rotate(-10deg)' }} />
      </Box>
      <Box sx={{ display: 'flex', alignItems: 'center', p: { xs: 2, sm: 5, md: 7 } }}>{children}</Box>
    </Card>
  </Box>;
}

/** Shared responsive sidebar used by every desktop workspace. */
export function WebSidebar({ items, label = 'Main navigation', brandSrc = uefLogoPath, brandLabel = 'UEF Coach AI' }: { items: WebNavItem[]; label?: string; brandSrc?: string; brandLabel?: string }) {
  return <Box component="nav" aria-label={label} sx={{ width: { xs: 64, sm: 248 }, minHeight: 'calc(100vh - 65px)', bgcolor: workspaceTokens.navSurface, color: workspaceTokens.ink, borderRight: '1px solid ' + workspaceTokens.border, flexShrink: 0 }}>
    {brandSrc === uefLogoPath ? (
      <>
        <Stack alignItems="center" spacing={0.75} sx={{ display: { xs: 'none', sm: 'flex' }, px: 2, py: 2.1, minHeight: 148 }}>
          <UefLogoMark height={100} src={brandSrc} background="transparent" />
          <Typography variant="subtitle2" fontWeight={850} sx={{ lineHeight: 1.15, color: workspaceTokens.navy }}>{brandLabel}</Typography>
        </Stack>
        <Box sx={{ display: { xs: 'flex', sm: 'none' }, justifyContent: 'center', px: 1, py: 1.4 }}>
          <UefLogoMark height={34} src={brandSrc} background="transparent" />
        </Box>
      </>
    ) : (
      <Stack direction="row" alignItems="center" spacing={1.25} sx={{ px: { xs: 1, sm: 2 }, py: 2.25, minHeight: 76 }}>
        <Box component="img" src={brandSrc} alt={brandLabel} sx={{ width: 38, height: 38, objectFit: 'contain', flexShrink: 0 }} />
        <Typography variant="subtitle2" fontWeight={850} sx={{ display: { xs: 'none', sm: 'block' }, lineHeight: 1.15, color: '#fff' }}>{brandLabel}</Typography>
      </Stack>
    )}
      <List sx={{ p: 1 }}>
      {items.map((item) => <ListItemButton key={item.id} selected={item.active} onClick={item.onClick} aria-label={item.ariaLabel ?? item.label} sx={{ minHeight: 46, mb: .5, borderRadius: 2, color: workspaceTokens.muted, '&.Mui-selected': { bgcolor: workspaceTokens.primary, color: '#fff', '&:hover': { bgcolor: workspaceTokens.primaryHover } }, '&:hover': { bgcolor: workspaceTokens.primarySoft } }}>
        <ListItemIcon sx={{ minWidth: { xs: 48, sm: 40 }, color: 'inherit' }}>{item.icon}</ListItemIcon>
        <ListItemText primary={item.label} sx={{ display: { xs: 'none', sm: 'block' } }} />
      </ListItemButton>)}
    </List>
  </Box>;
}

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'center' }} gap={2} sx={{ mb: 3, minWidth: 0 }}>
    <Box sx={{ minWidth: 0, flex: 1 }}><Typography variant="h4" component="h1" fontWeight={800} sx={{ overflowWrap: 'anywhere' }}>{title}</Typography>{description && <Typography color="text.secondary" sx={{ mt: .5, maxWidth: 850 }}>{description}</Typography>}</Box>
    {actions && <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" justifyContent={{ xs: 'stretch', sm: 'flex-end' }} sx={{ minWidth: 0, '& > *': { flexShrink: 0 } }}>{actions}</Stack>}
  </Stack>;
}

export function StatCard({ label, value, caption, color = 'default' }: { label: string; value: ReactNode; caption?: ReactNode; color?: 'default' | 'success' | 'warning' | 'error' | 'primary' }) {
  return <Card sx={{ flex: 1, minWidth: 0 }}><CardContent><Typography color="text.secondary" variant="body2">{label}</Typography><Typography variant="h4" fontWeight={800} sx={{ my: 1 }}>{value}</Typography>{caption && <Chip size="small" label={caption} color={color} />}</CardContent></Card>;
}

export function StatusChip({ label, status }: { label?: string; status: string }) {
  const color = status === 'VERIFIED' || status === 'PUBLISHED' || status === 'SHORTLISTED' || status === 'READY' || status === 'SUCCESS'
    ? 'success'
    : status === 'SUSPENDED' || status === 'REJECTED' || status === 'FAILED'
      ? 'error'
      : status === 'PENDING' || status === 'DRAFT' || status === 'PROCESSING'
        ? 'warning'
        : 'default';
  return <Chip size="small" label={label ?? status} color={color} />;
}

export function LoadingState({ label = 'Loading' }: { label?: string }) {
  return <Stack alignItems="center" spacing={1.5} sx={{ py: 6 }}><CircularProgress size={28} aria-label={label} /><Typography color="text.secondary">{label}…</Typography></Stack>;
}

export function EmptyState({ icon, title, message }: { icon?: ReactNode; title: string; message?: string }) {
  return <Stack alignItems="center" spacing={1} sx={{ py: 6, textAlign: 'center' }}>{icon}<Typography fontWeight={750}>{title}</Typography>{message && <Typography color="text.secondary" maxWidth={520}>{message}</Typography>}</Stack>;
}
