import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render } from "./render";

const { api, translate } = vi.hoisted(() => ({
  api: { recruiters: vi.fn(), activateRecruiter: vi.fn() },
  translate: (key: string, values?: Record<string, string | number>) => {
    const labels: Record<string, string> = {
      "admin-recruiters-title": "Recruiter accounts",
      "admin-recruiters-description": "Review recruiter signups",
      "admin-recruiters-search": "Search name or email",
      "admin-recruiter-name": "Name",
      "admin-recruiter-email": "Email",
      "admin-recruiter-created": "Registered",
      "admin-recruiter-status": "Status",
      "admin-recruiter-status-pending": "Pending activation",
      "admin-recruiter-status-active": "Active",
      "admin-recruiter-status-all": "All accounts",
      "admin-recruiter-activate": "Activate",
      "admin-recruiter-activating": "Activating",
      "admin-recruiter-activated": "{name} can now sign in as a recruiter.",
      "admin-recruiters-load-error": "Could not load recruiters",
      "admin-recruiter-activation-error": "Could not activate recruiter",
      "admin-recruiters-empty": "No recruiter accounts",
      "web-ui-079": "Actions",
    };
    return (labels[key] ?? key).replace(
      "{name}",
      String(values?.name ?? "{name}"),
    );
  },
}));

vi.mock("../src/infrastructure/apiClient", () => ({ api }));
vi.mock("../src/i18n", () => ({
  useTranslation: () => ({ locale: "en", t: translate }),
}));
vi.mock("@interview/design-system", async () => {
  const React = await import("react");
  return {
    workspaceTokens: { primary: "#2563eb", border: "#ddd" },
    useWorkspaceRefreshListener: () => undefined,
    WorkspaceLoading: () => React.createElement("div", null, "Loading"),
  };
});

import { Recruiters } from "../src/ui/admin/Recruiters";

describe("Admin recruiter activation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.recruiters.mockResolvedValue([
      {
        id: "recruiter-1",
        email: "recruiter@example.test",
        displayName: "Recruiter One",
        status: "PENDING",
        createdAt: "2026-10-24T00:00:00.000Z",
      },
    ]);
    api.activateRecruiter.mockResolvedValue({
      id: "recruiter-1",
      email: "recruiter@example.test",
      displayName: "Recruiter One",
      status: "ACTIVE",
      createdAt: "2026-10-24T00:00:00.000Z",
    });
  });

  it("keeps all supplied rows visible beyond the common table default page size", async () => {
    api.recruiters.mockResolvedValue(
      Array.from({ length: 12 }, (_, i) => ({
        id: "recruiter-" + i,
        email: "recruiter" + i + "@example.test",
        displayName: "Recruiter " + i,
        status: "ACTIVE",
        createdAt: "2026-12-18T00:00:00Z",
      })),
    );
    render(<Recruiters token="admin-token" />);
    expect(
      await screen.findByText("recruiter11@example.test"),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("row")).toHaveLength(13);
  });

  it("activates a pending account and displays its new status", async () => {
    render(<Recruiters token="admin-token" />);
    expect(
      await screen.findByText("recruiter@example.test"),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Activate" }));

    await waitFor(() =>
      expect(api.activateRecruiter).toHaveBeenCalledWith(
        "admin-token",
        "recruiter-1",
      ),
    );
    expect(
      await screen.findByText("Recruiter One can now sign in as a recruiter."),
    ).toBeInTheDocument();
    expect(screen.getByText("Active")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Activate" }),
    ).not.toBeInTheDocument();
  });
});
