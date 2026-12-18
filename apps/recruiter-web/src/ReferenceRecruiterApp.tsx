import { AdminTemplate, type LayoutNavInput } from "@cas/common-ui";
import {
  Briefcase01Icon,
  DashboardSquare01Icon,
  InboxIcon,
  Settings01Icon,
  UserSearch01Icon,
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
import { RecruiterAuth } from "./ui/RecruiterAuth";

type Page = "dashboard" | "opportunities" | "talent" | "inbox" | "settings";

import {
  Dashboard,
  Inbox,
  Opportunities,
  Settings,
  Talent,
} from "./ui/RecruiterPages";

export default function ReferenceRecruiterApp() {
  const { t } = useTranslation();

  const [session, setSession] = useState<Session | null>(() =>
    sessionStore.read(),
  );
  const [user, setUser] = useState<UserProfile | null>(null);
  const [page, setPage] = useState<Page>("dashboard");
  const [inboxConversationId, setInboxConversationId] = useState<string | null>(
    null,
  );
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
      if (
        type?.startsWith("notification.") ||
        type === "message.created" ||
        type === "application.created"
      )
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
        onOpenMessage={(conversationId) => {
          setInboxConversationId(conversationId);
          setPage("inbox");
        }}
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
    window.addEventListener("interview:recruiter-session-refreshed", refreshed);
    window.addEventListener("interview:recruiter-session-expired", expired);
    return () => {
      window.removeEventListener(
        "interview:recruiter-session-refreshed",
        refreshed,
      );
      window.removeEventListener(
        "interview:recruiter-session-expired",
        expired,
      );
    };
  }, []);
  if (!session) return <RecruiterAuth onLogin={setSession} />;
  const items = [
    { id: "dashboard", label: "web-ui-001", icon: DashboardSquare01Icon },
    { id: "opportunities", label: "web-ui-094", icon: Briefcase01Icon },
    { id: "talent", label: "web-ui-127", icon: UserSearch01Icon },
    { id: "inbox", label: "web-ui-128", icon: InboxIcon },
    { id: "settings", label: "web-ui-008", icon: Settings01Icon },
  ];
  function logout() {
    const refreshToken = session?.refreshToken;
    sessionStore.clear();
    setSession(null);
    setUser(null);
    if (refreshToken) void api.logout(refreshToken).catch(() => undefined);
  }
  function navigate(pageId: string) {
    const nextPage = pageId as Page;
    setPage(nextPage);
    if (nextPage !== "inbox") setInboxConversationId(null);
  }
  const navigation: LayoutNavInput[] = [
    {
      titleCategory: "recruiter-role-label",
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
      onNavigate={(path) => navigate(path.slice(1))}
      showPageHeader={false}
      brandName="Interview AI Coach"
      brandSubtitle={t("recruiter-role-label")}
      brandLogo={
        <img
          src="/brand/logo-horizontal.png"
          alt={t("web-ui-009")}
          className="interview-brand-logo"
        />
      }
      brandLogoWrapperClassName="interview-brand-mark"
      onClickBrand={() => navigate("dashboard")}
      userName={user?.displayName ?? t("workspace-user")}
      userEmail={user?.email ?? ""}
      signOutLabel="workspace-sign-out"
      onClickSignOut={logout}
      headerBeforeLanguageActions={toolbar}
      renderContent={() => (
        <>
          {page === "dashboard" && (
            <Dashboard
              token={session.accessToken}
              userId={session.user.id}
              onGo={navigate}
            />
          )}
          {page === "opportunities" && (
            <Opportunities token={session.accessToken} onGo={navigate} />
          )}
          {page === "talent" && (
            <Talent
              token={session.accessToken}
              onOpenConversation={(conversationId) => {
                setInboxConversationId(conversationId);
                setPage("inbox");
              }}
            />
          )}
          {page === "inbox" && (
            <Inbox
              token={session.accessToken}
              userId={session.user.id}
              initialConversationId={inboxConversationId}
            />
          )}
          {page === "settings" && (
            <Settings token={session.accessToken} user={user} />
          )}
        </>
      )}
    />
  );
}
