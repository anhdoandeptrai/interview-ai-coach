import { AdminTemplate, type LayoutNavInput } from "@cas/common-ui";
import {
  AiBrain01Icon,
  Analytics01Icon,
  CheckmarkBadge01Icon,
  DashboardSquare01Icon,
  Settings01Icon,
  Shield01Icon,
  StarIcon,
  UserGroupIcon,
  UserSettings01Icon,
} from "@hugeicons/core-free-icons";
import type { Notification, Session, UserProfile } from "@interview/contracts";
import {
  useWorkspaceRealtimeStatus,
  useWorkspaceVisibleRefresh,
  WorkspaceNotificationBell,
  WorkspaceRefreshControls,
  WorkspaceToolbar,
} from "@interview/design-system";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "./i18n";
import { api, connectRealtime, sessionStore } from "./infrastructure/apiClient";
import { AdminAuth } from "./ui/AdminAuth";

type Page =
  | "dashboard"
  | "learners"
  | "leaderboard"
  | "organizations"
  | "recruiters"
  | "moderation"
  | "reports"
  | "governance"
  | "settings";

import {
  Dashboard,
  Governance,
  Learners,
  Moderation,
  OrganizationVerification,
  Recruiters,
  Reports,
  Settings,
} from "./ui/AdminPages";

export default function ReferenceAdminApp() {
  const { t } = useTranslation();

  const [session, setSession] = useState<Session | null>(() =>
    sessionStore.read(),
  );
  const [user, setUser] = useState<UserProfile | null>(null);
  const [page, setPage] = useState<Page>("dashboard");
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadNotificationCount, setUnreadNotificationCount] = useState(0);
  const realtimeStatus = useWorkspaceRealtimeStatus(Boolean(session));
  useWorkspaceVisibleRefresh(Boolean(session));
  const loadNotifications = useCallback(async () => {
    if (!session) return;
    try {
      const feed = await api.notifications(session.accessToken);
      setNotifications(feed.items);
      setUnreadNotificationCount(feed.unreadCount);
    } catch {
      /* Keep the last successful notification state while offline. */
    }
  }, [session]);
  useEffect(() => {
    if (!session) return undefined;
    void loadNotifications();
    const refresh = () => void loadNotifications();
    const realtime = (event: Event) => {
      const type = (event as CustomEvent<{ type?: string }>).detail?.type;
      if (type?.startsWith("notification.") || type === "message.created")
        void loadNotifications();
    };
    window.addEventListener("interview:workspace-refresh", refresh);
    window.addEventListener("interview:realtime", realtime);
    return () => {
      window.removeEventListener("interview:workspace-refresh", refresh);
      window.removeEventListener("interview:realtime", realtime);
    };
  }, [loadNotifications, session]);
  const toolbar = (
    <WorkspaceToolbar>
      <WorkspaceRefreshControls
        status={realtimeStatus}
        labels={{
          refresh: t("admin-jobs-refresh"),
          live: t("realtime-status-live"),
          connecting: t("realtime-status-connecting"),
          reconnecting: t("realtime-status-reconnecting"),
        }}
        compact
      />
      <WorkspaceNotificationBell
        notifications={notifications}
        unreadCount={unreadNotificationCount}
        labels={{
          title: t("common-notifications"),
          empty: t("notifications-empty"),
          markAllRead: t("notifications-mark-all-read"),
          refresh: t("admin-jobs-refresh"),
        }}
        onRefresh={() => void loadNotifications()}
        onMarkRead={(id) => {
          void api
            .markNotificationRead(session!.accessToken, id)
            .then(loadNotifications)
            .catch(() => undefined);
        }}
        onMarkAllRead={() => {
          void api
            .markAllNotificationsRead(session!.accessToken)
            .then(loadNotifications)
            .catch(() => undefined);
        }}
        onOpenMessage={() => undefined}
      />
    </WorkspaceToolbar>
  );
  useEffect(() => {
    if (session)
      api
        .me(session.accessToken)
        .then(setUser)
        .catch(() => setUser(session.user as UserProfile));
  }, [session]);
  useEffect(() => {
    if (!session) return undefined;
    return connectRealtime(session.accessToken, (event) => {
      window.dispatchEvent(
        new CustomEvent("interview:realtime", { detail: event }),
      );
    });
  }, [session]);
  useEffect(() => {
    const refreshed = (event: Event) =>
      setSession((event as CustomEvent<Session>).detail);
    const expired = () => {
      sessionStore.clear();
      setSession(null);
      setUser(null);
    };
    window.addEventListener("interview:admin-session-refreshed", refreshed);
    window.addEventListener("interview:admin-session-expired", expired);
    return () => {
      window.removeEventListener(
        "interview:admin-session-refreshed",
        refreshed,
      );
      window.removeEventListener("interview:admin-session-expired", expired);
    };
  }, []);
  if (!session) return <AdminAuth onLogin={setSession} />;
  const items = [
    { id: "dashboard", label: "web-ui-001", icon: DashboardSquare01Icon },
    { id: "learners", label: "web-ui-002", icon: UserGroupIcon },
    { id: "leaderboard", label: "web-ui-003", icon: StarIcon },
    { id: "organizations", label: "web-ui-004", icon: CheckmarkBadge01Icon },
    {
      id: "recruiters",
      label: "admin-recruiters-title",
      icon: UserSettings01Icon,
    },
    { id: "moderation", label: "web-ui-005", icon: Shield01Icon },
    { id: "reports", label: "web-ui-006", icon: Analytics01Icon },
    { id: "governance", label: "web-ui-007", icon: AiBrain01Icon },
    { id: "settings", label: "web-ui-008", icon: Settings01Icon },
  ];
  function logout() {
    const refreshToken = session?.refreshToken;
    sessionStore.clear();
    setSession(null);
    setUser(null);
    if (refreshToken) void api.logout(refreshToken).catch(() => undefined);
  }
  const navigation: LayoutNavInput[] = [
    {
      titleCategory: "admin-role-label",
      children: items.map((item) => ({
        label: item.label,
        icon: item.icon,
        to: "/" + item.id,
        items: null,
      })),
    },
  ];
  return (
    <AdminTemplate
      navigation={navigation}
      activePath={"/" + page}
      onNavigate={(path) => setPage(path.slice(1) as Page)}
      showPageHeader={false}
      brandName="Interview AI Coach"
      brandSubtitle={t("admin-role-label")}
      brandLogo={
        <img
          src="/brand/logo-horizontal.png"
          alt={t("web-ui-009")}
          className="interview-brand-logo"
        />
      }
      brandLogoWrapperClassName="interview-brand-mark"
      onClickBrand={() => setPage("dashboard")}
      userName={user?.displayName ?? t("workspace-user")}
      userEmail={user?.email ?? ""}
      signOutLabel="workspace-sign-out"
      onClickSignOut={logout}
      headerBeforeLanguageActions={toolbar}
      renderContent={() => (
        <>
          {page === "dashboard" && <Dashboard token={session.accessToken} />}
          {page === "learners" && <Learners token={session.accessToken} />}
          {page === "leaderboard" && (
            <Learners token={session.accessToken} leaderboard />
          )}
          {page === "organizations" && (
            <OrganizationVerification token={session.accessToken} />
          )}
          {page === "recruiters" && <Recruiters token={session.accessToken} />}
          {page === "moderation" && <Moderation token={session.accessToken} />}
          {page === "reports" && <Reports token={session.accessToken} />}
          {page === "governance" && <Governance token={session.accessToken} />}
          {page === "settings" && (
            <Settings token={session.accessToken} user={user} />
          )}
        </>
      )}
    />
  );
}
