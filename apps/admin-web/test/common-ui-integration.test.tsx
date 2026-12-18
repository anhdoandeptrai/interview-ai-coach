import { useLocale, useTheme } from "@cas/common-ui";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider, useTranslation } from "../src/i18n";

vi.mock("../src/infrastructure/apiClient", () => ({
  API_URL: "http://api.test/api/v1",
}));
function Probe() {
  const { t, locale, setLocale, refreshCatalog } = useTranslation();
  const common = useLocale();
  const theme = useTheme();
  return (
    <>
      <h1>{t("web-ui-014")}</h1>
      <p>{String(common.t("table.noResults", {}))}</p>
      <output>{locale}</output>
      <button onClick={() => setLocale("en")}>English</button>
      <button onClick={refreshCatalog}>Refresh</button>
      <button onClick={() => theme.setMode("dark")}>Dark</button>
    </>
  );
}
describe("common UI product integration", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });
  it("defaults to light even when the operating system prefers dark", async () => {
    const matchMedia = window.matchMedia;
    vi.spyOn(window, "matchMedia").mockImplementation((query) => ({
      ...matchMedia(query),
      matches: query === "(prefers-color-scheme: dark)",
    }));
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("Offline")));
    render(
      <I18nProvider userId="light-default">
        <Probe />
      </I18nProvider>,
    );
    await screen.findByRole("heading", { name: "Mật khẩu" });
    await waitFor(() =>
      expect(document.documentElement.dataset.theme).toBe("light"),
    );
  });
  it("keeps product and shared translations available offline and switches both together", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("Offline")));
    render(
      <I18nProvider userId="user-1">
        <Probe />
      </I18nProvider>,
    );
    expect(
      await screen.findByRole("heading", { name: "Mật khẩu" }),
    ).toBeInTheDocument();
    expect(screen.getByText("vi")).toBeInTheDocument();
    expect(
      await screen.findByText("Không có kết quả phù hợp."),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "English" }));
    await waitFor(() => expect(document.documentElement.lang).toBe("en-US"));
    expect(screen.getByText("en")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Password" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("No results match the current filters."),
    ).toBeInTheDocument();
    vi.mocked(fetch).mockResolvedValue({
      ok: true,
      json: async () => ({ entries: { "web-ui-014": "Secret code" } }),
    } as Response);
    await userEvent.click(screen.getByRole("button", { name: "Refresh" }));
    expect(
      await screen.findByRole("heading", { name: "Secret code" }),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Dark" }));
    await waitFor(() =>
      expect(document.documentElement.dataset.theme).toBe("dark"),
    );
  });
  it("keeps theme preferences separate for different signed-in users", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue({ ok: true, json: async () => ({ entries: {} }) }),
    );
    const first = render(
      <I18nProvider userId="user-1">
        <Probe />
      </I18nProvider>,
    );
    await screen.findByRole("heading", { name: "Mật khẩu" });
    await userEvent.click(screen.getByRole("button", { name: "Dark" }));
    await waitFor(() =>
      expect(document.documentElement.dataset.theme).toBe("dark"),
    );
    first.unmount();
    const second = render(
      <I18nProvider userId="user-2">
        <Probe />
      </I18nProvider>,
    );
    await waitFor(() =>
      expect(document.documentElement.dataset.theme).toBe("light"),
    );
    second.unmount();
    render(
      <I18nProvider userId="user-1">
        <Probe />
      </I18nProvider>,
    );
    await waitFor(() =>
      expect(document.documentElement.dataset.theme).toBe("dark"),
    );
  });
});
