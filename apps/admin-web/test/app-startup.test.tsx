import { AppStartup } from "@interview/design-system";
import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => vi.useRealTimers());

describe("application startup splash", () => {
  it("waits for readiness, then reveals the application and does not restart on later loading", () => {
    vi.useFakeTimers();
    const { rerender } = render(
      <AppStartup ready={false} loadingLabel="Loading Interview">
        <button>Sign in</button>
      </AppStartup>,
    );
    expect(
      screen.getByRole("status", { name: "Loading Interview" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Sign in" }),
    ).not.toBeInTheDocument();
    act(() => vi.advanceTimersByTime(600));
    expect(screen.getByRole("status")).toBeInTheDocument();
    rerender(
      <AppStartup ready loadingLabel="Loading Interview">
        <button>Sign in</button>
      </AppStartup>,
    );
    act(() => vi.advanceTimersByTime(200));
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sign in" })).toBeInTheDocument();
    rerender(
      <AppStartup ready={false} loadingLabel="Loading Interview">
        <button>Sign in</button>
      </AppStartup>,
    );
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sign in" })).toBeInTheDocument();
  });

  it("does not expose interactive content while the entry animation is covering it", () => {
    vi.useFakeTimers();
    render(
      <AppStartup ready loadingLabel="Loading Interview">
        <button>Sign in</button>
      </AppStartup>,
    );
    expect(
      screen.queryByRole("button", { name: "Sign in" }),
    ).not.toBeInTheDocument();
    act(() => vi.advanceTimersByTime(500));
    act(() => vi.advanceTimersByTime(200));
    expect(screen.getByRole("button", { name: "Sign in" })).toBeInTheDocument();
  });
});
