import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render } from "./render";

const { api, sessionStore } = vi.hoisted(() => ({
  api: { login: vi.fn(), register: vi.fn() },
  sessionStore: { write: vi.fn(), clear: vi.fn(), read: vi.fn(() => null) },
}));

vi.mock("../src/infrastructure/apiClient", () => ({
  api,
  sessionStore,
  connectRealtime: vi.fn(() => () => undefined),
}));
vi.mock("../src/i18n", () => ({
  useTranslation: () => ({
    t: (key: string) =>
      ({
        "web-ui-013": "Email",
        "web-ui-014": "Password",
        "web-ui-115": "Full name",
        "web-extra-ui-047": "Sign in",
        "web-extra-ui-031": "Create account",
        "web-extra-ui-033": "Create recruiter account",
        "web-extra-ui-032": "Back to sign in",
        "web-extra-ui-028": "Recruiter sign in",
        "web-extra-ui-027": "Create recruiter account",
        "web-extra-ui-030": "Sign in to continue",
        "web-extra-ui-029": "Register to continue",
        "auth-role-recruiter-error":
          "This account does not have the recruiter role",
        "recruiter-registration-pending":
          "Account is waiting for Admin activation",
        "recruiter-account-pending":
          "This recruiter account is still waiting for Admin activation",
        "common-something-went-wrong": "Something went wrong",
        "web-ui-015": "or",
        "web-ui-130": "Continue with SSO",
        "web-ui-009": "Interview Coach",
        "web-ui-129": "Recruiter portal",
      })[key] ?? key,
  }),
}));

import { RecruiterAuth } from "../src/ui/RecruiterAuth";

describe("RecruiterAuth", () => {
  beforeEach(() => vi.clearAllMocks());

  it("registers a recruiter and keeps the account pending for Admin activation", async () => {
    api.register.mockResolvedValue({ id: "recruiter-1", status: "PENDING" });
    const onLogin = vi.fn();
    render(<RecruiterAuth onLogin={onLogin} />);

    await userEvent.click(
      screen.getByRole("button", { name: "Create recruiter account" }),
    );
    fireEvent.change(screen.getByLabelText("Full name"), {
      target: { value: "Recruiter One" },
    });
    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "recruiter@example.test" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "password" },
    });
    await userEvent.click(
      screen.getByRole("button", { name: "Create account" }),
    );

    await waitFor(() =>
      expect(api.register).toHaveBeenCalledWith({
        email: "recruiter@example.test",
        password: "password",
        displayName: "Recruiter One",
      }),
    );
    expect(
      await screen.findByText("Account is waiting for Admin activation"),
    ).toBeInTheDocument();
    expect(sessionStore.write).not.toHaveBeenCalled();
    expect(onLogin).not.toHaveBeenCalled();
  });

  it("blocks non-recruiter accounts from entering the recruiter portal", async () => {
    api.login.mockResolvedValue({
      accessToken: "learner-access",
      refreshToken: "learner-refresh",
      user: { id: "learner-1", roles: ["LEARNER"] },
    });
    const onLogin = vi.fn();
    render(<RecruiterAuth onLogin={onLogin} />);

    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "learner@example.test" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "password" },
    });
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));

    expect(
      await screen.findByText("This account does not have the recruiter role"),
    ).toBeInTheDocument();
    expect(sessionStore.write).not.toHaveBeenCalled();
    expect(onLogin).not.toHaveBeenCalled();
  });

  it("explains that a pending recruiter account needs admin activation", async () => {
    api.login.mockRejectedValue(
      Object.assign(new Error("forbidden"), { status: 403 }),
    );
    render(<RecruiterAuth onLogin={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "recruiter@example.test" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "password" },
    });
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(
      await screen.findByText(
        "This recruiter account is still waiting for Admin activation",
      ),
    ).toBeInTheDocument();
  });
});
