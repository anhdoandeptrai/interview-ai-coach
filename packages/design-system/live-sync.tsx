import {
  Badge,
  Button,
  Popover,
  PopoverContent,
  PopoverTrigger,
  ScrollArea,
} from "@cas/common-ui/shadcn";
import { Notification01Icon, RefreshIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useEffect, useRef, useState, type ReactNode } from "react";

export const WORKSPACE_REFRESH_EVENT = "interview:workspace-refresh";
export const WORKSPACE_REALTIME_EVENT = "interview:realtime";
export type WorkspaceRefreshSource = "manual" | "automatic" | "visible";
export type WorkspaceRealtimeStatus = "connecting" | "live" | "reconnecting";
export type WorkspaceNotification = {
  id: string;
  type: string;
  title: string;
  body: string;
  readAt: string | null;
  createdAt: string;
  data?: Record<string, unknown> | null;
};

export function requestWorkspaceRefresh(
  source: WorkspaceRefreshSource = "manual",
) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent(WORKSPACE_REFRESH_EVENT, { detail: { source } }),
  );
}

export function useWorkspaceRefreshListener(
  refresh: () => void | Promise<void>,
  enabled = true,
) {
  const refreshRef = useRef(refresh);
  useEffect(() => {
    refreshRef.current = refresh;
  }, [refresh]);
  useEffect(() => {
    if (!enabled) return undefined;
    const onRefresh = () => {
      if (document.visibilityState === "visible") void refreshRef.current();
    };
    const onRealtime = (event: Event) => {
      if (document.visibilityState !== "visible") return;
      const type = (event as CustomEvent<{ type?: string }>).detail?.type;
      if (
        type &&
        type !== "realtime.connected" &&
        type !== "realtime.disconnected" &&
        type !== "notification.read" &&
        type !== "notification.read-all" &&
        type !== "conversation.read"
      ) {
        void refreshRef.current();
      }
    };
    window.addEventListener(WORKSPACE_REFRESH_EVENT, onRefresh);
    window.addEventListener(WORKSPACE_REALTIME_EVENT, onRealtime);
    return () => {
      window.removeEventListener(WORKSPACE_REFRESH_EVENT, onRefresh);
      window.removeEventListener(WORKSPACE_REALTIME_EVENT, onRealtime);
    };
  }, [enabled]);
}

export function useWorkspaceRealtimeStatus(
  enabled = true,
): WorkspaceRealtimeStatus {
  const [status, setStatus] = useState<WorkspaceRealtimeStatus>("connecting");
  useEffect(() => {
    if (!enabled) {
      setStatus("connecting");
      return undefined;
    }
    const onRealtime = (event: Event) => {
      const type = (event as CustomEvent<{ type?: string }>).detail?.type;
      if (type === "realtime.connected") setStatus("live");
      if (type === "realtime.disconnected") setStatus("reconnecting");
    };
    window.addEventListener(WORKSPACE_REALTIME_EVENT, onRealtime);
    return () =>
      window.removeEventListener(WORKSPACE_REALTIME_EVENT, onRealtime);
  }, [enabled]);
  return status;
}

/** Refresh visible screens once after a tab returns from the background. */
export function useWorkspaceVisibleRefresh(enabled = true) {
  useEffect(() => {
    if (!enabled) return undefined;
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible")
        requestWorkspaceRefresh("visible");
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () =>
      document.removeEventListener("visibilitychange", onVisibilityChange);
  }, [enabled]);
}

export function useWorkspaceRealtimeListener(
  types: string[],
  refresh: () => void | Promise<void>,
  enabled = true,
) {
  const refreshRef = useRef(refresh);
  const typesRef = useRef(types);
  useEffect(() => {
    refreshRef.current = refresh;
  }, [refresh]);
  useEffect(() => {
    typesRef.current = types;
  }, [types]);
  useEffect(() => {
    if (!enabled) return undefined;
    const onRealtime = (event: Event) => {
      if (document.visibilityState !== "visible") return;
      const type = (event as CustomEvent<{ type?: string }>).detail?.type;
      if (type && typesRef.current.includes(type)) void refreshRef.current();
    };
    window.addEventListener(WORKSPACE_REALTIME_EVENT, onRealtime);
    return () =>
      window.removeEventListener(WORKSPACE_REALTIME_EVENT, onRealtime);
  }, [enabled]);
}

export function WorkspaceRefreshControls({
  labels,
  compact = false,
  status = "connecting",
  refreshing = false,
}: {
  labels: {
    refresh: string;
    live: string;
    connecting: string;
    reconnecting: string;
  };
  compact?: boolean;
  status?: WorkspaceRealtimeStatus;
  refreshing?: boolean;
}) {
  const statusLabel =
    status === "live"
      ? labels.live
      : status === "reconnecting"
        ? labels.reconnecting
        : labels.connecting;
  return (
    <div className="interview-header-tools">
      <Badge
        variant="secondary"
        data-tone={status === "live" ? "success" : "default"}
        className={compact ? "interview-live-status" : ""}
        aria-live="polite"
      >
        {statusLabel}
      </Badge>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={() => requestWorkspaceRefresh("manual")}
        aria-label={labels.refresh}
        title={labels.refresh}
        disabled={refreshing}
      >
        <HugeiconsIcon icon={RefreshIcon} size={18} />
      </Button>
    </div>
  );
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
  labels: {
    title: string;
    empty: string;
    markAllRead: string;
    refresh: string;
  };
  onRefresh: () => void;
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onOpenMessage: (conversationId: string) => void;
}) {
  const [open, setOpen] = useState(false);
  function selectNotification(notification: WorkspaceNotification) {
    if (!notification.readAt) onMarkRead(notification.id);
    setOpen(false);
    const conversationId = notification.data?.conversationId;
    if (notification.type === "MESSAGE" && typeof conversationId === "string")
      onOpenMessage(conversationId);
  }
  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) onRefresh();
      }}
    >
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={labels.title}
          className="interview-notification-trigger"
        >
          <HugeiconsIcon icon={Notification01Icon} size={20} />
          {unreadCount > 0 && (
            <Badge className="interview-notification-count">
              {unreadCount > 99 ? "99+" : unreadCount}
            </Badge>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="interview-notifications">
        <div className="interview-notification-header">
          <strong>{labels.title}</strong>
          <div className="interview-header-tools">
            <Button type="button" size="sm" variant="ghost" onClick={onRefresh}>
              {labels.refresh}
            </Button>
            {unreadCount > 0 && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={onMarkAllRead}
              >
                {labels.markAllRead}
              </Button>
            )}
          </div>
        </div>
        <ScrollArea className="interview-notification-list">
          {notifications.slice(0, 8).map((notification) => (
            <button
              type="button"
              key={notification.id}
              onClick={() => selectNotification(notification)}
              className="interview-notification"
              data-unread={!notification.readAt}
            >
              <strong>{notification.title}</strong>
              <span>{notification.body}</span>
              <time dateTime={notification.createdAt}>
                {new Date(notification.createdAt).toLocaleString()}
              </time>
            </button>
          ))}
          {!notifications.length && (
            <p className="interview-notification-empty">{labels.empty}</p>
          )}
        </ScrollArea>
      </PopoverContent>
    </Popover>
  );
}
export function WorkspaceToolbar({ children }: { children: ReactNode }) {
  return <div className="interview-header-tools">{children}</div>;
}
