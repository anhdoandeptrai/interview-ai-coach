import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render } from "./render";

const { api, setLocale, translate } = vi.hoisted(() => ({
  api: {
    conversations: vi.fn(),
    messages: vi.fn(),
    markConversationRead: vi.fn(),
    sendMessage: vi.fn(),
    organizations: vi.fn(),
    opportunities: vi.fn(),
    createOpportunity: vi.fn(),
    settings: vi.fn(),
    updateSettings: vi.fn(),
    applications: vi.fn(),
    updateApplicationStatus: vi.fn(),
    updateProfile: vi.fn(),
    updateOrganization: vi.fn(),
    availableLocales: vi.fn(),
  },
  setLocale: vi.fn(),
  translate: (key: string) =>
    ({
      "nav-inbox": "Inbox",
      "inbox-dock-hint": "Messages with candidates",
      "inbox-search": "Search conversations",
      "inbox-write-message": "Write a message",
      "inbox-sent": "Sent",
      "inbox-seen": "Seen",
      "web-ui-094": "Opportunities",
      "web-ui-149": "Manage job postings",
      "web-ui-150": "New opportunity",
      "web-ui-153": "Search opportunities",
      "web-ui-071": "All statuses",
      "web-ui-072": "Draft",
      "web-ui-073": "Published",
      "web-ui-074": "Closed",
      "web-ui-062": "Clear filters",
      "web-ui-154": "Loading jobs",
      "web-extra-ui-037": "Create opportunity",
      "web-ui-155": "Close editor",
      "web-ui-156": "Title",
      "web-ui-157": "Description",
      "web-ui-158": "At least 10 characters",
      "web-ui-148": "Location",
      "web-ui-159": "Select workplace",
      "web-ui-160": "Hybrid",
      "web-ui-163": "Required skills",
      "web-ui-164": "Comma separated",
      "web-ui-165": "Preferred skills",
      "web-ui-166": "Comma separated",
      "web-ui-167": "Match scoring weights",
      "web-ui-168": "Required weight",
      "web-ui-169": "Preferred weight",
      "web-ui-170": "Context weight",
      "web-ui-171": "Match threshold",
      "web-ui-172": "Weights must total 100",
      "web-extra-ui-038": "Create draft",
      "recruiter-draft-created": "Draft created",
      "web-ui-112": "Profile",
      "web-ui-179": "Organization",
      "web-ui-114": "Notifications",
      "web-ui-113": "Language",
      "web-ui-177": "Loading settings",
      "web-ui-008": "Settings",
      "web-ui-178": "Configure your account",
      "web-ui-180": "Phone",
      "web-ui-115": "Display name",
      "web-ui-013": "Email",
      "web-ui-183": "Organization name",
      "web-ui-184": "Organization description",
      "web-ui-187": "Choose your language",
      "web-extra-ui-039": "Save organization",
      "web-ui-116": "Bio",
      "web-ui-181": "Save profile",
      "web-ui-186": "Notifications",
      "web-extra-ui-023": "Enabled",
      "web-extra-ui-024": "Disabled",
      "web-ui-120": "Vietnamese",
      "web-ui-121": "English",
      "web-ui-077": "Applicants",
      "web-ui-131": "Shortlisted",
      "web-ui-188": "Review applicants",
      "web-ui-189": "Select a job",
      "web-ui-190": "Search applicants",
      "web-ui-191": "Applied",
      "web-ui-192": "Rejected",
      "web-ui-193": "Match",
      "web-ui-194": "Readiness",
      "web-ui-195": "Practice score",
      "web-ui-196": "No applicants",
      "web-ui-197": "Applicant details",
      "web-ui-198": "Compatibility score",
      "web-ui-199": "Evaluated sessions",
      "web-ui-200": "CV",
      "web-ui-201": "Invite to interview",
      "web-ui-202": "Shortlist",
      "web-ui-203": "Reject",
      "web-extra-ui-041": "Email hidden",
      "web-extra-ui-042": "No CV",
      "web-extra-ui-043": "No matching skills yet",
      "web-ui-133": "Recruiter overview",
      "web-ui-134": "Hiring activity",
      "web-ui-135": "Create a job",
      "web-ui-136": "Published jobs",
      "web-ui-137": "Conversations",
      "web-ui-138": "Hiring pipeline",
      "web-ui-139": "Candidates by stage",
      "web-ui-140": "Recent conversations",
      "web-ui-141": "Keep up with applicants",
      "web-ui-142": "Open inbox",
      "web-ui-143": "No conversations yet",
      "web-ui-144": "Job postings",
      "web-ui-145": "Review open roles",
      "web-ui-146": "View all jobs",
      "web-ui-147": "No job postings yet",
      "web-ui-075": "Job",
      "web-ui-076": "Organization",
      "web-ui-078": "Status",
      "web-ui-079": "Actions",
      "web-extra-ui-034": "No messages yet",
      "recruiter-trend-live-data": "Live data",
      "recruiter-required-skill-weight": "Required weight",
      "recruiter-preferred-skill-weight": "Preferred weight",
      "recruiter-role-context-weight": "Context weight",
      "recruiter-match-threshold": "Match threshold",
      "recruiter-shortlist-action": "Priority",
    })[key] ?? key,
}));

vi.mock("../src/infrastructure/apiClient", () => ({ api }));
vi.mock("../src/i18n", () => ({
  useTranslation: () => ({ locale: "en", setLocale, t: translate }),
}));
vi.mock("@interview/design-system", async () => {
  const React = await import("react");
  return {
    workspaceTokens: { primary: "#2563eb", border: "#ddd", ink: "#111" },
    useWorkspaceRefreshListener: (refresh: () => void) => {
      React.useEffect(() => {
        window.addEventListener("interview:workspace-refresh", refresh);
        window.addEventListener("interview:realtime", refresh);
        return () => {
          window.removeEventListener("interview:workspace-refresh", refresh);
          window.removeEventListener("interview:realtime", refresh);
        };
      }, [refresh]);
    },
    useWorkspaceRealtimeListener: () => undefined,
    WorkspaceLoading: () => React.createElement("div", null, "Loading"),
    WorkspaceKpi: () => React.createElement("div"),
  };
});

import { Dashboard } from "../src/ui/recruiter/Dashboard-OpportunityTable";
import { Inbox } from "../src/ui/recruiter/Inbox";
import { Opportunities } from "../src/ui/recruiter/Opportunities";
import { Settings } from "../src/ui/recruiter/Settings";
import { Talent } from "../src/ui/recruiter/Talent-TalentDrawer";

const organization = {
  id: "org-1",
  name: "Example Org",
  slug: "example-org",
  status: "VERIFIED",
  description: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};
const user = {
  id: "recruiter-1",
  email: "recruiter@example.test",
  displayName: "Recruiter",
  phone: null,
  bio: null,
  avatarObjectKey: null,
  roles: ["RECRUITER"],
  emailVerified: true,
};
const settings = {
  id: "settings-1",
  userId: user.id,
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
};

describe("recruiter workflows", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.conversations.mockResolvedValue([
      {
        id: "conversation-1",
        type: "DIRECT",
        applicationId: null,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
        participants: [
          {
            userId: user.id,
            user: { id: user.id, displayName: user.displayName },
          },
          {
            userId: "candidate-1",
            user: { id: "candidate-1", displayName: "Candidate One" },
          },
        ],
        messages: [
          {
            id: "message-1",
            senderId: "candidate-1",
            body: "Hello",
            createdAt: "2026-01-01T00:00:00.000Z",
            readAt: null,
          },
        ],
      },
    ]);
    api.messages.mockResolvedValue([
      {
        id: "message-1",
        conversationId: "conversation-1",
        senderId: "candidate-1",
        body: "Hello",
        createdAt: "2026-01-01T00:00:00.000Z",
        readAt: null,
        sender: { id: "candidate-1", displayName: "Candidate One" },
      },
    ]);
    api.markConversationRead.mockResolvedValue(undefined);
    api.sendMessage.mockResolvedValue({
      id: "message-2",
      conversationId: "conversation-1",
      senderId: user.id,
      body: "Thanks for reaching out.",
      createdAt: "2026-01-01T00:01:00.000Z",
      readAt: null,
      sender: { id: user.id, displayName: user.displayName },
    });
    api.organizations.mockResolvedValue([organization]);
    api.opportunities.mockResolvedValue([]);
    api.applications.mockResolvedValue([]);
    api.updateApplicationStatus.mockResolvedValue({});
    api.createOpportunity.mockResolvedValue({});
    api.updateProfile.mockResolvedValue({});
    api.updateOrganization.mockResolvedValue({
      ...organization,
      name: "Updated Org",
      description: "Updated description",
    });
    api.settings.mockResolvedValue(settings);
    api.updateSettings.mockResolvedValue({
      ...settings,
      notificationsEnabled: false,
    });
    api.availableLocales.mockResolvedValue([
      { locale: "en", name: "English" },
      { locale: "vi", name: "Tiếng Việt" },
    ]);
  });

  it("loads a candidate conversation and sends a reply", async () => {
    vi.spyOn(document, "hasFocus").mockReturnValue(true);
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      value: "visible",
    });
    render(<Inbox token="recruiter-token" userId={user.id} />);
    await userEvent.click(
      await screen.findByRole("button", { name: /Candidate One/ }),
    );
    const composer = await screen.findByPlaceholderText("Write a message");
    expect(screen.getAllByText("Candidate One").length).toBeGreaterThan(0);
    fireEvent.change(composer, {
      target: { value: "Thanks for reaching out." },
    });
    fireEvent.keyDown(composer, { key: "Enter", code: "Enter", charCode: 13 });

    await waitFor(() =>
      expect(api.sendMessage).toHaveBeenCalledWith(
        "recruiter-token",
        "conversation-1",
        "Thanks for reaching out.",
        [],
      ),
    );
    await waitFor(() =>
      expect(api.markConversationRead).toHaveBeenCalledWith(
        "recruiter-token",
        "conversation-1",
      ),
    );

    const conversationCalls = api.conversations.mock.calls.length;
    const messageCalls = api.messages.mock.calls.length;
    window.dispatchEvent(
      new CustomEvent("interview:realtime", {
        detail: {
          type: "message.created",
          data: { conversationId: "conversation-1" },
        },
      }),
    );
    await waitFor(() => {
      expect(api.conversations.mock.calls.length).toBeGreaterThan(
        conversationCalls,
      );
      expect(api.messages.mock.calls.length).toBeGreaterThan(messageCalls);
    });
  });

  it("creates a job using valid multi-signal scoring weights", async () => {
    render(<Opportunities token="recruiter-token" onGo={() => undefined} />);
    await userEvent.click(
      await screen.findByRole("button", { name: "New opportunity" }),
    );
    fireEvent.change(screen.getByRole("textbox", { name: "Title" }), {
      target: { value: "Flutter Engineer" },
    });
    fireEvent.change(screen.getByRole("textbox", { name: "Description" }), {
      target: { value: "Build mobile product features." },
    });
    expect(screen.getByLabelText("Required weight")).toHaveValue(70);
    expect(screen.getByLabelText("Preferred weight")).toHaveValue(20);
    expect(screen.getByLabelText("Context weight")).toHaveValue(10);
    await userEvent.click(screen.getByRole("button", { name: "Create draft" }));

    await waitFor(() =>
      expect(api.createOpportunity).toHaveBeenCalledWith(
        "recruiter-token",
        expect.objectContaining({
          organizationId: organization.id,
          title: "Flutter Engineer",
          requiredWeight: 70,
          preferredWeight: 20,
          contextWeight: 10,
          matchThreshold: 60,
        }),
      ),
    );
  });

  it("preserves a job draft when saving fails and allows a retry", async () => {
    api.createOpportunity.mockRejectedValueOnce(
      new Error("Unable to save draft"),
    );
    render(<Opportunities token="recruiter-token" onGo={() => undefined} />);
    await userEvent.click(
      await screen.findByRole("button", { name: "New opportunity" }),
    );
    fireEvent.change(screen.getByRole("textbox", { name: "Title" }), {
      target: { value: "Flutter Engineer" },
    });
    fireEvent.change(screen.getByRole("textbox", { name: "Description" }), {
      target: { value: "Build mobile product features." },
    });
    await userEvent.click(screen.getByRole("button", { name: "Create draft" }));
    expect(await screen.findByText("Unable to save draft")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Flutter Engineer")).toBeInTheDocument();
    expect(
      screen.getByDisplayValue("Build mobile product features."),
    ).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    await userEvent.click(
      await screen.findByRole("button", { name: "Create draft" }),
    );
    await waitFor(() => expect(api.createOpportunity).toHaveBeenCalledTimes(2));
  });

  it("updates notification preferences from account settings", async () => {
    render(<Settings token="recruiter-token" user={user} />);
    await userEvent.click(
      await screen.findByRole("tab", { name: "Notifications" }),
    );
    await userEvent.click(screen.getByRole("button", { name: "Enabled" }));

    await waitFor(() =>
      expect(api.updateSettings).toHaveBeenCalledWith("recruiter-token", {
        notificationsEnabled: false,
      }),
    );
  });

  it("saves recruiter profile and organization settings and changes locale", async () => {
    render(<Settings token="recruiter-token" user={user} />);
    fireEvent.change(
      await screen.findByRole("textbox", { name: "Display name" }),
      { target: { value: "Dana Recruiter" } },
    );
    await userEvent.click(screen.getByRole("button", { name: "Save profile" }));
    await waitFor(() =>
      expect(api.updateProfile).toHaveBeenCalledWith("recruiter-token", {
        displayName: "Dana Recruiter",
        phone: "",
        bio: "",
      }),
    );

    await userEvent.click(screen.getByRole("tab", { name: "Organization" }));
    fireEvent.change(
      screen.getByRole("textbox", { name: "Organization name" }),
      { target: { value: "Updated Org" } },
    );
    fireEvent.change(
      screen.getByRole("textbox", { name: "Organization description" }),
      { target: { value: "Updated description" } },
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Save organization" }),
    );
    await waitFor(() =>
      expect(api.updateOrganization).toHaveBeenCalledWith(
        "recruiter-token",
        "org-1",
        {
          name: "Updated Org",
          description: "Updated description",
        },
      ),
    );

    await userEvent.click(screen.getByRole("tab", { name: "Language" }));
    await userEvent.click(screen.getByRole("combobox"));
    await userEvent.click(
      await screen.findByRole("option", { name: "Vietnamese" }),
    );
    expect(setLocale).toHaveBeenCalledWith("vi");
  });

  it("shows dashboard activity and links to job management", async () => {
    api.opportunities.mockResolvedValue([
      {
        id: "job-1",
        title: "Flutter Engineer",
        description: "Build mobile features.",
        location: "Ho Chi Minh City",
        workplace: "Hybrid",
        status: "PUBLISHED",
        requiredSkills: ["Flutter"],
        preferredSkills: ["Dart"],
        requiredWeight: 70,
        preferredWeight: 20,
        contextWeight: 10,
        matchThreshold: 60,
        publishedAt: "2026-01-01T00:00:00Z",
        organization: {
          id: organization.id,
          name: organization.name,
          slug: organization.slug,
          status: "VERIFIED",
        },
      },
    ]);
    api.conversations.mockResolvedValue([]);
    api.applications.mockResolvedValue([
      { status: "SHORTLISTED", practiceSummary: { completedSessions: 1 } },
    ]);
    const onGo = vi.fn();
    render(<Dashboard token="recruiter-token" userId={user.id} onGo={onGo} />);
    expect(await screen.findByText("Recruiter overview")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Create a job" }));
    expect(onGo).toHaveBeenCalledWith("opportunities");
  });

  it("opens an applicant review and shortlists the candidate", async () => {
    const opportunity = {
      id: "job-1",
      title: "Flutter Engineer",
      description: "Build mobile features.",
      location: "Ho Chi Minh City",
      workplace: "Hybrid",
      status: "PUBLISHED",
      requiredSkills: ["Flutter"],
      preferredSkills: ["Dart"],
      requiredWeight: 70,
      preferredWeight: 20,
      contextWeight: 10,
      matchThreshold: 60,
      publishedAt: "2026-01-01T00:00:00Z",
      organization: {
        id: organization.id,
        name: organization.name,
        slug: organization.slug,
        status: "VERIFIED",
      },
    };
    const applicant = {
      id: "application-1",
      opportunityId: opportunity.id,
      learnerId: "learner-1",
      status: "APPLIED",
      createdAt: "2026-01-01T00:00:00Z",
      updatedAt: "2026-01-01T00:00:00Z",
      rank: 1,
      learner: {
        id: "learner-1",
        displayName: "Dana Le",
        email: "dana@example.test",
        bio: null,
        allowRecruiterMessages: true,
      },
      practiceSummary: {
        completedSessions: 2,
        evaluatedSessions: 2,
        averageScore: 84,
        bestScore: 91,
      },
      practiceEvidence: [],
      readinessScore: 82,
      compatibilityScore: 88,
      scoreBreakdown: null,
      matchingSkills: ["Flutter"],
      requiredSkills: ["Flutter"],
      matchThreshold: 60,
      cv: {
        id: "cv-1",
        filename: "dana.pdf",
        extractedText: null,
        updatedAt: "2026-01-01T00:00:00Z",
      },
    };
    api.opportunities.mockResolvedValue([opportunity]);
    api.applications.mockResolvedValue([applicant]);
    api.updateApplicationStatus.mockResolvedValue({
      ...applicant,
      status: "SHORTLISTED",
    });
    render(
      <Talent token="recruiter-token" onOpenConversation={() => undefined} />,
    );
    await userEvent.click(await screen.findByText("Dana Le"));
    await userEvent.click(
      await screen.findByRole("button", { name: "Priority" }),
    );
    await waitFor(() =>
      expect(api.updateApplicationStatus).toHaveBeenCalledWith(
        "recruiter-token",
        "application-1",
        "SHORTLISTED",
      ),
    );
  });
});
