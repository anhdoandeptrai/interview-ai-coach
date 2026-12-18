import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render } from "./render";

const { api, sessionStore } = vi.hoisted(() => ({
  api: { login: vi.fn(), logout: vi.fn() },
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
        "web-extra-ui-047": "Sign in",
        "auth-role-admin-error":
          "This account does not have the administrator role",
        "common-something-went-wrong": "Something went wrong",
        "web-ui-010": "Admin portal",
        "web-ui-012": "Sign in to continue",
        "web-ui-015": "or",
        "web-ui-016": "Continue with SSO",
        "web-ui-009": "Interview Coach",
      })[key] ?? key,
  }),
}));

import { AdminAuth } from "../src/ui/AdminAuth";

describe("AdminAuth", () => {
  beforeEach(() => vi.clearAllMocks());

  it("stores a session only after an administrator role is confirmed", async () => {
    const session = {
      accessToken: "admin-access",
      refreshToken: "admin-refresh",
      user: { id: "admin-1", roles: ["UNIVERSITY_ADMIN"] },
    };
    api.login.mockResolvedValue(session);
    const onLogin = vi.fn();
    render(<AdminAuth onLogin={onLogin} />);

    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "admin@example.test" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "password" },
    });
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));

    await waitFor(() => expect(onLogin).toHaveBeenCalledWith(session));
    expect(sessionStore.write).toHaveBeenCalledWith(session);
  });

  it("rejects a learner session and displays the role error", async () => {
    api.login.mockResolvedValue({
      accessToken: "learner-access",
      refreshToken: "learner-refresh",
      user: { id: "learner-1", roles: ["LEARNER"] },
    });
    const onLogin = vi.fn();
    render(<AdminAuth onLogin={onLogin} />);

    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "learner@example.test" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "password" },
    });
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));

    expect(
      await screen.findByText(
        "This account does not have the administrator role",
      ),
    ).toBeInTheDocument();
    expect(sessionStore.write).not.toHaveBeenCalled();
    expect(onLogin).not.toHaveBeenCalled();
  });
});
