import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render } from "./render";

const { api, translate, setLocale } = vi.hoisted(() => ({
  api: {
    analytics: vi.fn(),
    activity: vi.fn(),
    audit: vi.fn(),
    exportResearchDataset: vi.fn(),
    exportMediaLabelQueue: vi.fn(),
    exportAudit: vi.fn(),
    exportOverview: vi.fn(),
    exportLearners: vi.fn(),
    opportunities: vi.fn(),
    updateOpportunityStatus: vi.fn(),
    learners: vi.fn(),
    leaderboard: vi.fn(),
    settings: vi.fn(),
    updateSettings: vi.fn(),
    availableLocales: vi.fn(),
    updateProfile: vi.fn(),
    importTranslationCatalog: vi.fn(),
  },
  setLocale: vi.fn(),
  translate: (key: string) =>
    ({
      "web-ui-039": "AI governance",
      "web-ui-041": "AI runs",
      "web-ui-042": "AI failures",
      "web-ui-043": "Average latency",
      "web-ui-045": "Research dataset",
      "web-ui-047": "Export research NDJSON",
      "web-ui-048": "Media label queue",
      "web-ui-050": "Export media NDJSON",
      "admin-research-exported": "Research export ready",
      "web-ui-097": "Reports",
      "web-ui-002": "Active learners",
      "web-ui-056": "Completed sessions",
      "web-ui-026": "Evaluations",
      "web-ui-019": "Average score",
      "web-extra-ui-021": "Export audit CSV",
      "web-ui-105": "Audit log",
      "web-ui-110": "No audit entries",
      "common-report-downloaded": "Report downloaded",
      "web-ui-068": "Job moderation",
      "web-ui-070": "Search jobs",
      "web-ui-071": "All statuses",
      "web-ui-072": "Draft",
      "web-ui-073": "Published",
      "web-ui-074": "Closed",
      "web-ui-075": "Job",
      "web-ui-076": "Organization",
      "web-ui-077": "Applications",
      "web-ui-078": "Status",
      "web-ui-080": "Close",
      "web-ui-081": "Publish",
      "web-ui-096": "Confirm",
      "web-ui-086": "Cancel",
      "web-extra-ui-012": "Publish job?",
      "web-extra-ui-014": "Confirm publication.",
      "admin-job-published": "Job published",
      "admin-jobs-auto-refresh": "Auto refresh",
      "admin-jobs-refresh": "Refresh",
      "web-ui-054": "Learner details",
      "web-ui-057": "Search learners",
      "web-ui-058": "All readiness",
      "web-ui-063": "Export CSV",
      "web-ui-064": "Sessions",
      "web-ui-065": "Best score",
      "web-ui-066": "Readiness",
      "web-ui-067": "No learners",
      "web-ui-055": "Average score",
      "web-ui-020": "Coaching status",
      "web-extra-ui-008": "Learner accounts",
      "web-ui-008": "Settings",
      "web-ui-111": "Manage admin settings",
      "web-ui-112": "Profile",
      "web-ui-113": "Language",
      "web-ui-114": "Notifications",
      "web-ui-115": "Name",
      "web-ui-013": "Email",
      "web-ui-116": "Bio",
      "web-ui-117": "Save profile",
      "web-ui-118": "Language",
      "web-ui-119": "Choose language",
      "web-ui-120": "Vietnamese",
      "web-ui-121": "English",
      "web-ui-122": "Translation catalog",
      "web-ui-123": "Import language entries",
      "web-ui-124": "Import catalog",
      "web-ui-125": "Notifications",
      "web-ui-126": "Receive updates",
      "web-extra-ui-023": "Enabled",
      "web-extra-ui-024": "Disabled",
      "common-notifications-updated": "Notification preference saved",
    })[key] ?? key,
}));

vi.mock("../src/infrastructure/apiClient", () => ({ api }));
vi.mock("../src/i18n", () => ({
  useTranslation: () => ({
    locale: "en",
    setLocale,
    refreshCatalog: vi.fn(),
    t: translate,
  }),
}));
vi.mock("@interview/design-system", async () => {
  const React = await import("react");
  return {
    workspaceTokens: { primary: "#2563eb", border: "#ddd" },
    WORKSPACE_REFRESH_EVENT: "interview:workspace-refresh",
    WORKSPACE_REALTIME_EVENT: "interview:workspace-realtime",
    useWorkspaceRefreshListener: () => undefined,
    WorkspaceRefreshControls: () => React.createElement("div"),
    WorkspaceLoading: () => React.createElement("div", null, "Loading"),
    WorkspaceKpi: ({
      label,
      value,
    }: {
      label: string;
      value: string | number;
    }) => React.createElement("div", null, `${label}: ${value}`),
  };
});

import { Dashboard } from "../src/ui/admin/ActivityTable-Dashboard";
import { Governance } from "../src/ui/admin/Governance";
import { Learners } from "../src/ui/admin/LearnerDrawer-Learners";
import { Moderation } from "../src/ui/admin/Moderation";
import { Reports } from "../src/ui/admin/Reports";
import { Settings } from "../src/ui/admin/Settings";

describe("admin governance and reporting", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(
      () => undefined,
    );
    const createObjectURL = vi.fn(() => "blob:admin-export");
    const revokeObjectURL = vi.fn();
    Object.defineProperty(window.URL, "createObjectURL", {
      configurable: true,
      value: createObjectURL,
    });
    Object.defineProperty(window.URL, "revokeObjectURL", {
      configurable: true,
      value: revokeObjectURL,
    });
    Object.defineProperty(globalThis.URL, "createObjectURL", {
      configurable: true,
      value: createObjectURL,
    });
    Object.defineProperty(globalThis.URL, "revokeObjectURL", {
      configurable: true,
      value: revokeObjectURL,
    });
    api.analytics.mockResolvedValue({
      activeLearners: 4,
      completedSessions: 3,
      documentsProcessed: 2,
      evaluationsSucceeded: 2,
      averageScore: 81,
      mediaCaptures: 0,
      mediaAnalyzed: 0,
      coachingSessions: 3,
      coachingReady: 2,
      aiRuns: 7,
      aiFailures: 1,
      aiAverageLatencyMs: 42,
      aiCostMicros: null,
      researchExamples: 2,
      mediaLabelQueueSize: 1,
    });
    api.activity.mockResolvedValue([]);
    api.audit.mockResolvedValue([]);
    api.opportunities.mockResolvedValue([]);
    api.updateOpportunityStatus.mockResolvedValue({});
    api.learners.mockResolvedValue([]);
    api.leaderboard.mockResolvedValue([]);
    api.settings.mockResolvedValue({
      id: "settings-1",
      userId: "admin-1",
      theme: "system",
      notificationsEnabled: true,
      defaultDurationSeconds: 900,
      publicEmail: false,
      publicBio: false,
      publicCv: false,
      allowRecruiterMessages: true,
      researchDataConsent: false,
      researchConsentVersion: null,
      researchConsentedAt: null,
      geminiTextConsent: false,
      geminiTextConsentVersion: null,
      geminiTextConsentedAt: null,
      facialScoringConsent: false,
      facialScoringConsentVersion: null,
      facialScoringConsentedAt: null,
    });
    api.updateSettings.mockImplementation(
      async (_token: string, update: { notificationsEnabled: boolean }) => ({
        id: "settings-1",
        userId: "admin-1",
        theme: "system",
        notificationsEnabled: update.notificationsEnabled,
        defaultDurationSeconds: 900,
        publicEmail: false,
        publicBio: false,
        publicCv: false,
        allowRecruiterMessages: true,
        researchDataConsent: false,
        researchConsentVersion: null,
        researchConsentedAt: null,
        geminiTextConsent: false,
        geminiTextConsentVersion: null,
        geminiTextConsentedAt: null,
        facialScoringConsent: false,
        facialScoringConsentVersion: null,
        facialScoringConsentedAt: null,
      }),
    );
    api.availableLocales.mockResolvedValue([
      { locale: "en", name: "English" },
      { locale: "vi", name: "Tiếng Việt" },
    ]);
    api.updateProfile.mockResolvedValue({});
    api.importTranslationCatalog.mockResolvedValue({
      locale: "vi",
      version: 1,
    });
    api.exportResearchDataset.mockResolvedValue({} as Blob);
    api.exportAudit.mockResolvedValue(new Blob(["action\n"]));
  });

  it("shows Worker AI telemetry and starts a research export", async () => {
    render(<Governance token="admin-token" />);
    expect(await screen.findByText("AI governance")).toBeInTheDocument();
    expect(screen.getByText("AI runs: 7")).toBeInTheDocument();
    expect(screen.getByText("AI failures: 1")).toBeInTheDocument();
    expect(screen.getByText("Average latency: 42 ms")).toBeInTheDocument();

    await userEvent.click(
      screen.getByRole("button", { name: "Export research NDJSON" }),
    );
    await waitFor(() =>
      expect(api.exportResearchDataset).toHaveBeenCalledWith("admin-token"),
    );
    expect(
      await screen.findByText("Research export ready"),
    ).toBeInTheDocument();
  });

  it("loads reports and requests an audit export", async () => {
    render(<Reports token="admin-token" />);

    expect(await screen.findByText("Audit log")).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole("button", { name: "Export audit CSV" }),
    );
    await waitFor(() =>
      expect(api.exportAudit).toHaveBeenCalledWith("admin-token"),
    );
    expect(await screen.findByText("Report downloaded")).toBeInTheDocument();
  });

  it("confirms a verified job publish action in moderation", async () => {
    api.opportunities.mockResolvedValue([
      {
        id: "job-1",
        title: "Flutter Engineer",
        description: "Build mobile features.",
        location: "Ho Chi Minh City",
        workplace: "Hybrid",
        status: "DRAFT",
        requiredSkills: ["Flutter"],
        preferredSkills: ["Dart"],
        requiredWeight: 70,
        preferredWeight: 20,
        contextWeight: 10,
        matchThreshold: 60,
        publishedAt: null,
        applicationCount: 2,
        createdAt: "2026-01-01T00:00:00Z",
        updatedAt: "2026-01-01T00:00:00Z",
        organization: {
          id: "org-1",
          name: "Example Org",
          slug: "example-org",
          status: "VERIFIED",
        },
      },
    ]);
    render(
      <Moderation
        token="admin-token"
        refreshInterval={60}
        onRefreshIntervalChange={() => undefined}
      />,
    );
    await userEvent.click(
      await screen.findByRole("button", { name: "Publish" }),
    );
    await userEvent.click(screen.getByRole("button", { name: "Confirm" }));
    await waitFor(() =>
      expect(api.updateOpportunityStatus).toHaveBeenCalledWith(
        "admin-token",
        "job-1",
        "PUBLISHED",
      ),
    );
  });

  it("loads a learner list and updates notification settings", async () => {
    api.learners.mockResolvedValue([
      {
        id: "learner-1",
        displayName: "Dana Le",
        email: "dana@example.test",
        createdAt: "2026-01-01T00:00:00Z",
        lastActiveAt: "2026-01-02T00:00:00Z",
        sessions: 3,
        completedSessions: 2,
        averageScore: 84,
        bestScore: 91,
        confidence: 0.8,
        mediaCaptures: 1,
        analyzedMedia: 1,
        mediaReadiness: "READY",
        coachingStatus: "READY",
      },
    ]);
    const { unmount } = render(<Learners token="admin-token" />);
    expect(await screen.findByText("Dana Le")).toBeInTheDocument();
    unmount();

    render(
      <Settings
        token="admin-token"
        user={{
          id: "admin-1",
          email: "admin@example.test",
          displayName: "Admin",
          phone: null,
          bio: null,
          avatarObjectKey: null,
          roles: ["UNIVERSITY_ADMIN"],
          emailVerified: true,
        }}
      />,
    );
    await userEvent.click(
      await screen.findByRole("tab", { name: "Notifications" }),
    );
    await userEvent.click(
      await screen.findByRole("button", { name: "Enabled" }),
    );
    await waitFor(() =>
      expect(api.updateSettings).toHaveBeenCalledWith("admin-token", {
        notificationsEnabled: false,
      }),
    );
  });

  it("loads dashboard activity and the admin learner leaderboard", async () => {
    api.learners.mockResolvedValue([
      {
        id: "dashboard-learner",
        displayName: "Dashboard Learner",
        email: "dash@example.test",
        createdAt: "2026-01-01T00:00:00Z",
        lastActiveAt: "2026-01-02T00:00:00Z",
        sessions: 4,
        completedSessions: 3,
        averageScore: 82,
        bestScore: 91,
        confidence: 0.8,
        mediaCaptures: 0,
        analyzedMedia: 0,
        mediaReadiness: "INSUFFICIENT_DATA",
        coachingStatus: "READY",
      },
    ]);
    const { unmount } = render(<Dashboard token="admin-token" />);
    expect(await screen.findByText("Dashboard Learner")).toBeInTheDocument();
    expect(api.analytics).toHaveBeenCalledWith("admin-token");
    expect(api.activity).toHaveBeenCalledWith("admin-token", 30);
    unmount();

    api.leaderboard.mockResolvedValue([
      {
        id: "ranked-learner",
        displayName: "Ranked Learner",
        email: "ranked@example.test",
        createdAt: "2026-01-01T00:00:00Z",
        lastActiveAt: "2026-01-02T00:00:00Z",
        sessions: 3,
        completedSessions: 3,
        averageScore: 85,
        bestScore: 90,
        confidence: 0.9,
        mediaCaptures: 0,
        analyzedMedia: 0,
        mediaReadiness: "READY",
        coachingStatus: "READY",
        rank: 1,
      },
    ]);
    render(<Learners token="admin-token" leaderboard />);
    expect(await screen.findByText("Ranked Learner")).toBeInTheDocument();
    expect(api.leaderboard).toHaveBeenCalledWith("admin-token");
  });

  it("switches admin locale and imports a JSON translation catalog", async () => {
    const { container } = render(
      <Settings
        token="admin-token"
        user={{
          id: "admin-1",
          email: "admin@example.test",
          displayName: "Admin",
          phone: null,
          bio: null,
          avatarObjectKey: null,
          roles: ["UNIVERSITY_ADMIN"],
          emailVerified: true,
        }}
      />,
    );
    await userEvent.click(await screen.findByRole("tab", { name: "Language" }));
    await userEvent.click(screen.getByRole("combobox"));
    await userEvent.click(
      await screen.findByRole("option", { name: "Vietnamese" }),
    );
    expect(setLocale).toHaveBeenCalledWith("vi");

    const input = container.querySelector('input[type="file"]');
    expect(input).not.toBeNull();
    const file = new File(
      [
        JSON.stringify({
          locale: "vi",
          entries: { "practice-start-session": "Bắt đầu" },
        }),
      ],
      "catalog.json",
      { type: "application/json" },
    );
    Object.defineProperty(file, "text", {
      configurable: true,
      value: async () =>
        JSON.stringify({
          locale: "vi",
          entries: { "practice-start-session": "Bắt đầu" },
        }),
    });
    fireEvent.change(input!, { target: { files: [file] } });
    await waitFor(() =>
      expect(api.importTranslationCatalog).toHaveBeenCalledWith(
        "admin-token",
        expect.objectContaining({
          locale: "vi",
          entries: { "practice-start-session": "Bắt đầu" },
          sourceFile: "catalog.json",
        }),
      ),
    );
  });
});
