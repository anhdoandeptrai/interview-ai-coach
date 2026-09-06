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

export type WebNavItem = {
  id: string;
  label: string;
  icon: ReactNode;
  active?: boolean;
  onClick: () => void;
  ariaLabel?: string;
};

export function BrandLockup({ src = '/brand/logo-horizontal.png', label = 'Interview AI Coach', width = 260 }: { src?: string; label?: string; width?: number }) {
  return <Box component="img" src={src} alt={label} sx={{ width, maxWidth: '100%', height: 104, objectFit: 'contain' }} />;
}

/** Shared responsive sidebar used by every desktop workspace. */
export function WebSidebar({ items, label = 'Main navigation', brandSrc = '/brand/logo-icon.png', brandLabel = 'Interview AI Coach' }: { items: WebNavItem[]; label?: string; brandSrc?: string; brandLabel?: string }) {
  return <Box component="nav" aria-label={label} sx={{ width: { xs: 72, md: 248 }, borderRight: 1, borderColor: 'divider', minHeight: 'calc(100vh - 65px)', bgcolor: 'background.paper', flexShrink: 0 }}>
    <Stack direction="row" alignItems="center" spacing={1.25} sx={{ px: { xs: 1, md: 2 }, py: 2.25, minHeight: 76 }}>
      <Box component="img" src={brandSrc} alt={brandLabel} sx={{ width: 38, height: 38, objectFit: 'contain', flexShrink: 0 }} />
      <Typography variant="subtitle2" fontWeight={850} sx={{ display: { xs: 'none', md: 'block' }, lineHeight: 1.15 }}>{brandLabel}</Typography>
    </Stack>
    <List sx={{ p: 1 }}>
      {items.map((item) => <ListItemButton key={item.id} selected={item.active} onClick={item.onClick} aria-label={item.ariaLabel ?? item.label}>
        <ListItemIcon sx={{ minWidth: { xs: 48, md: 40 } }}>{item.icon}</ListItemIcon>
        <ListItemText primary={item.label} sx={{ display: { xs: 'none', md: 'block' } }} />
      </ListItemButton>)}
    </List>
  </Box>;
}

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'center' }} gap={2} sx={{ mb: 3 }}>
    <Box><Typography variant="h4" component="h1" fontWeight={800}>{title}</Typography>{description && <Typography color="text.secondary" sx={{ mt: .5 }}>{description}</Typography>}</Box>
    {actions && <Stack direction="row" spacing={1} flexWrap="wrap">{actions}</Stack>}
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
