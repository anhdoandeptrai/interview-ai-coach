import {
  AdminTemplate,
  type LayoutNavInput,
  type SiteHeaderSearchConfig,
  type SiteHeaderSearchItem,
} from "@cas/common-ui";
import { HugeiconsIcon } from "@hugeicons/react";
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
import { useCallback, useEffect, useMemo, useState } from "react";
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

const VALID_PAGES: ReadonlySet<Page> = new Set<Page>([
  "dashboard",
  "opportunities",
  "talent",
  "inbox",
  "settings",
]);

function readPageFromLocation(): Page {
  if (typeof window === "undefined") return "dashboard";
  const segment = window.location.pathname.replace(/^\/+|\/+$/gu, "");
  return VALID_PAGES.has(segment as Page) ? (segment as Page) : "dashboard";
}

export default function ReferenceRecruiterApp() {
  const { t, locale } = useTranslation();

  const [session, setSession] = useState<Session | null>(() =>
    sessionStore.read(),
  );
  const [user, setUser] = useState<UserProfile | null>(null);
  const [page, setPageState] = useState<Page>(() => readPageFromLocation());
  const setPage = useCallback((next: Page, replace = false) => {
    const safePage: Page = VALID_PAGES.has(next) ? next : "dashboard";
    setPageState(safePage);
    if (typeof window !== "undefined") {
      const targetPath = "/" + safePage;
      if (window.location.pathname !== targetPath) {
        if (replace) window.history.replaceState(null, "", targetPath);
        else window.history.pushState(null, "", targetPath);
      }
    }
  }, []);
  useEffect(() => {
    const onPopState = () => setPageState(readPageFromLocation());
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);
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
  const sessionUserId = session?.user.id ?? null;
  const sessionAccessToken = session?.accessToken ?? null;
  useEffect(() => {
    if (!sessionUserId || !sessionAccessToken) return undefined;
    let active = true;
    api
      .me(sessionAccessToken)
      .then((profile) => {
        if (active) setUser(profile);
      })
      .catch(() => {
        if (active && session) setUser(session.user as UserProfile);
      });
    return () => {
      active = false;
    };
  }, [sessionUserId]);
  useEffect(() => {
    if (!sessionUserId || !sessionAccessToken) return undefined;
    return connectRealtime(sessionAccessToken, (event) => {
      window.dispatchEvent(
        new CustomEvent("interview:realtime", { detail: event }),
      );
    });
  }, [sessionUserId]);
  useEffect(() => {
    const refreshed = (event: Event) =>
      setSession((event as CustomEvent<Session>).detail);
    const expired = () => {
      sessionStore.clear();
      setSession(null);
      setUser(null);
      setNotifications([]);
      setUnreadNotificationCount(0);
      setInboxConversationId(null);
      setPage("dashboard");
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
  function logout() {
    const refreshToken = session?.refreshToken;
    sessionStore.clear();
    setSession(null);
    setUser(null);
    setNotifications([]);
    setUnreadNotificationCount(0);
    setInboxConversationId(null);
    setPage("dashboard");
    if (refreshToken) void api.logout(refreshToken).catch(() => undefined);
  }
  const navigate = useCallback(
    (pageId: string) => {
      const normalized = pageId.replace(/^\/+|\/+$/gu, "") as Page;
      const nextPage: Page = VALID_PAGES.has(normalized)
        ? normalized
        : "dashboard";
      setPage(nextPage);
      if (nextPage !== "inbox") setInboxConversationId(null);
    },
    [setPage],
  );
  const navigation = useMemo<LayoutNavInput[]>(
    () => [
      {
        titleCategory: "nav-group-overview",
        children: [
          {
            label: "web-ui-001",
            icon: DashboardSquare01Icon,
            to: "/dashboard",
            items: null,
          },
        ],
      },
      {
        titleCategory: "nav-group-hiring",
        children: [
          {
            label: "web-ui-094",
            icon: Briefcase01Icon,
            to: "/opportunities",
            items: null,
          },
          {
            label: "web-ui-127",
            icon: UserSearch01Icon,
            to: "/talent",
            items: null,
          },
          {
            label: "web-ui-128",
            icon: InboxIcon,
            to: "/inbox",
            items: null,
          },
        ],
      },
      {
        titleCategory: "nav-group-workspace",
        children: [
          {
            label: "web-ui-008",
            icon: Settings01Icon,
            to: "/settings",
            items: null,
          },
        ],
      },
    ],
    [],
  );
  const headerSearch = useMemo<SiteHeaderSearchConfig>(() => {
    const isVi = locale.startsWith("vi");
    const items: SiteHeaderSearchItem[] = [];
    for (const entry of navigation) {
      if ("titleCategory" in entry) {
        const group = t(entry.titleCategory);
        for (const child of entry.children) {
          if (!child.to) continue;
          items.push({
            id: child.to,
            label: t(child.label),
            group,
            keywords: [child.to, child.label],
            icon: child.icon ? (
              <HugeiconsIcon
                icon={child.icon}
                size={16}
                strokeWidth={1.8}
                aria-hidden="true"
              />
            ) : undefined,
            onSelect: () => navigate(child.to!.slice(1)),
          });
        }
      }
    }
    return {
      items,
      placeholder: isVi ? "Tìm kiếm tính năng..." : "Search pages...",
      dialogTitle: isVi ? "Tìm kiếm tính năng" : "Search pages",
      dialogDescription: isVi
        ? "Tìm và mở nhanh các trang tuyển dụng."
        : "Find and quickly open workspace pages.",
    };
  }, [locale, navigate, navigation, t]);
  if (!session) return <RecruiterAuth onLogin={setSession} />;
  return (
    <AdminTemplate
      navigation={navigation}
      activePath={"/" + page}
      onNavigate={(path) => navigate(path.slice(1))}
      showPageHeader={false}
      search={headerSearch}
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
      footer={
        <footer className="interview-shell-footer">
          <div className="interview-shell-footer__brand">
            <img
              src="/brand/logo-horizontal.png"
              alt=""
              className="interview-shell-footer__logo"
            />
            <span className="interview-shell-footer__name">
              Interview AI Coach
            </span>
            <span aria-hidden="true" className="interview-shell-footer__sep">
              •
            </span>
            <span>© 2026</span>
          </div>
          <span>{t("recruiter-role-label")}</span>
        </footer>
      }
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
            <Settings
              token={session.accessToken}
              user={user}
              onProfileUpdated={setUser}
            />
          )}
        </>
      )}
    />
  );
}
