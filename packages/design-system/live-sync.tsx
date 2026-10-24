import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Badge, Box, Button, IconButton, List, ListItemButton, ListItemText, Popover, Stack, Typography } from '@mui/material';
import { workspaceTokens } from './role-workspace';

export const WORKSPACE_REFRESH_EVENT = 'interview:workspace-refresh';
export const WORKSPACE_REALTIME_EVENT = 'interview:realtime';
export type WorkspaceRefreshSource = 'manual' | 'automatic' | 'visible';
export type WorkspaceRealtimeStatus = 'connecting' | 'live' | 'reconnecting';
export type WorkspaceNotification = {
  id: string;
  type: string;
  title: string;
  body: string;
  readAt: string | null;
  createdAt: string;
  data?: Record<string, unknown> | null;
};

export function requestWorkspaceRefresh(source: WorkspaceRefreshSource = 'manual') {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(WORKSPACE_REFRESH_EVENT, { detail: { source } }));
}

export function useWorkspaceRefreshListener(refresh: () => void | Promise<void>, enabled = true) {
  const refreshRef = useRef(refresh);
  useEffect(() => { refreshRef.current = refresh; }, [refresh]);
  useEffect(() => {
    if (!enabled) return undefined;
    const onRefresh = () => {
      if (document.visibilityState === 'visible') void refreshRef.current();
    };
    const onRealtime = (event: Event) => {
      if (document.visibilityState !== 'visible') return;
      const type = (event as CustomEvent<{ type?: string }>).detail?.type;
      if (type && type !== 'realtime.disconnected') void refreshRef.current();
    };
    window.addEventListener(WORKSPACE_REFRESH_EVENT, onRefresh);
    window.addEventListener(WORKSPACE_REALTIME_EVENT, onRealtime);
    return () => {
      window.removeEventListener(WORKSPACE_REFRESH_EVENT, onRefresh);
      window.removeEventListener(WORKSPACE_REALTIME_EVENT, onRealtime);
    };
  }, [enabled]);
}

export function useWorkspaceRealtimeStatus(enabled = true): WorkspaceRealtimeStatus {
  const [status, setStatus] = useState<WorkspaceRealtimeStatus>('connecting');
  useEffect(() => {
    if (!enabled) {
      setStatus('connecting');
      return undefined;
    }
    const onRealtime = (event: Event) => {
      const type = (event as CustomEvent<{ type?: string }>).detail?.type;
      if (type === 'realtime.connected') setStatus('live');
      if (type === 'realtime.disconnected') setStatus('reconnecting');
    };
    window.addEventListener(WORKSPACE_REALTIME_EVENT, onRealtime);
    return () => window.removeEventListener(WORKSPACE_REALTIME_EVENT, onRealtime);
  }, [enabled]);
  return status;
}

/** Refresh visible screens once after a tab returns from the background. */
export function useWorkspaceVisibleRefresh(enabled = true) {
  useEffect(() => {
    if (!enabled) return undefined;
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') requestWorkspaceRefresh('visible');
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, [enabled]);
}

export function useWorkspaceRealtimeListener(types: string[], refresh: () => void | Promise<void>, enabled = true) {
  const refreshRef = useRef(refresh);
  const typesRef = useRef(types);
  useEffect(() => { refreshRef.current = refresh; }, [refresh]);
  useEffect(() => { typesRef.current = types; }, [types]);
  useEffect(() => {
    if (!enabled) return undefined;
    const onRealtime = (event: Event) => {
      if (document.visibilityState !== 'visible') return;
      const type = (event as CustomEvent<{ type?: string }>).detail?.type;
      if (type && typesRef.current.includes(type)) void refreshRef.current();
    };
    window.addEventListener(WORKSPACE_REALTIME_EVENT, onRealtime);
    return () => window.removeEventListener(WORKSPACE_REALTIME_EVENT, onRealtime);
  }, [enabled]);
}

export function WorkspaceRefreshControls({
  labels,
  compact = false,
  status = 'connecting',
  refreshing = false,
}: {
  labels: { refresh: string; live: string; connecting: string; reconnecting: string };
  compact?: boolean;
  status?: WorkspaceRealtimeStatus;
  refreshing?: boolean;
}) {
  const statusLabel = status === 'live' ? labels.live : status === 'reconnecting' ? labels.reconnecting : labels.connecting;
  return <Stack direction="row" spacing={0.8} alignItems="center" sx={{ flexShrink: 0 }}>
    <Stack direction="row" spacing={0.65} alignItems="center" aria-live="polite" sx={{ display: { xs: compact ? 'none' : 'flex', sm: 'flex' }, px: 1.1, height: 34, borderRadius: 99, bgcolor: status === 'live' ? '#ECFDF3' : '#F3F4F6', color: status === 'live' ? '#16803D' : '#667085' }}>
      <Box component="span" aria-hidden sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: status === 'live' ? '#21A453' : status === 'reconnecting' ? '#E99B17' : '#98A2B3' }} />
      <Typography variant="caption" fontWeight={700}>{statusLabel}</Typography>
    </Stack>
    <IconButton
      size="small"
      onClick={() => requestWorkspaceRefresh('manual')}
      aria-label={labels.refresh}
      title={labels.refresh}
      disabled={refreshing}
      sx={{ width: 36, height: 36, color: 'text.secondary', transition: 'transform 180ms ease', '&:hover': { transform: 'rotate(45deg)' } }}
    >
      <Box component="span" aria-hidden sx={{ fontSize: 20, lineHeight: 1, display: 'inline-block', animation: refreshing ? 'workspace-spin 850ms linear infinite' : 'none', '@keyframes workspace-spin': { to: { transform: 'rotate(360deg)' } } }}>↻</Box>
    </IconButton>
  </Stack>;
}

export function WorkspaceNotificationBell({
  notifications,
  unreadCount,
  labels,
  onRefresh,
  onMarkRead,
  onMarkAllRead,
  onOpenMessage,
}: {
  notifications: WorkspaceNotification[];
  unreadCount: number;
  labels: { title: string; empty: string; markAllRead: string; refresh: string };
  onRefresh: () => void;
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onOpenMessage: (conversationId: string) => void;
}) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const open = Boolean(anchor);
  const recent = notifications.slice(0, 8);

  const selectNotification = (notification: WorkspaceNotification) => {
    if (!notification.readAt) onMarkRead(notification.id);
    const conversationId = typeof notification.data?.conversationId === 'string' ? notification.data.conversationId : null;
    setAnchor(null);
    if (notification.type === 'MESSAGE' && conversationId) onOpenMessage(conversationId);
  };

  return <>
    <IconButton aria-label={labels.title} size="small" onClick={(event) => { setAnchor(event.currentTarget); onRefresh(); }} sx={{ color: workspaceTokens.ink, mx: 0.25 }}>
      <Badge badgeContent={unreadCount} color="primary" max={99}>
        <Box component="span" aria-hidden sx={{ display: 'block', width: 12, height: 13, border: '1.5px solid currentColor', borderRadius: '8px 8px 3px 3px', position: 'relative', '&::after': { content: '""', position: 'absolute', width: 4, height: 2, bgcolor: 'currentColor', borderRadius: 2, left: 2.5, bottom: -4 } }} />
      </Badge>
    </IconButton>
    <Popover
      open={open}
      anchorEl={anchor}
      onClose={() => setAnchor(null)}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      transformOrigin={{ vertical: 'top', horizontal: 'right' }}
      PaperProps={{ sx: { width: { xs: 'calc(100vw - 24px)', sm: 370 }, maxWidth: 370, mt: 1, border: '1px solid ' + workspaceTokens.border } }}
    >
      <Stack direction="row" alignItems="center" spacing={1} sx={{ px: 2, py: 1.3, borderBottom: '1px solid ' + workspaceTokens.border }}>
        <Typography fontWeight={800} sx={{ flex: 1 }}>{labels.title}</Typography>
        <Button size="small" onClick={onRefresh}>{labels.refresh}</Button>
        {unreadCount > 0 && <Button size="small" onClick={onMarkAllRead}>{labels.markAllRead}</Button>}
      </Stack>
      {recent.length ? <List dense disablePadding sx={{ maxHeight: 420, overflowY: 'auto' }}>
        {recent.map((notification) => <ListItemButton key={notification.id} onClick={() => selectNotification(notification)} sx={{ alignItems: 'flex-start', bgcolor: notification.readAt ? 'transparent' : '#F3F7FF', borderBottom: '1px solid #EEF2F7' }}>
          <ListItemText
            primary={<Typography variant="body2" fontWeight={notification.readAt ? 600 : 800}>{notification.title}</Typography>}
            secondary={<><Typography component="span" variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.3 }}>{notification.body}</Typography><Typography component="span" variant="caption" color="text.disabled" sx={{ display: 'block', mt: 0.4 }}>{new Date(notification.createdAt).toLocaleString()}</Typography></>}
          />
        </ListItemButton>)}
      </List> : <Box sx={{ p: 3, textAlign: 'center' }}><Typography variant="body2" color="text.secondary">{labels.empty}</Typography></Box>}
    </Popover>
  </>;
}

export function WorkspaceToolbar({ children }: { children: ReactNode }) {
  return <Stack direction="row" spacing={0.8} alignItems="center" sx={{ flexShrink: 0 }}>{children}</Stack>;
}
