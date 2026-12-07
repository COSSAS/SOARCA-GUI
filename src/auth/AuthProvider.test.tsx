// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import toast from "react-hot-toast";
import { ThemeProvider } from "styled-components";
import { afterEach, expect, it, vi } from "vitest";

import { AuthProvider } from "@/auth/AuthProvider";
import { useAuth } from "@/auth/AuthContext";
import { isSigningOut, resetSigningOut } from "@/auth/oidc";
import { loadSession } from "@/auth/session";
import { Button } from "@/components/Button";
import { theme } from "@/theme";

vi.mock("@/auth/session", () => ({ loadSession: vi.fn() }));

afterEach(() => {
  cleanup();
  resetSigningOut();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

function renderSignOutButton() {
  vi.mocked(loadSession).mockResolvedValue({
    user: {
      subject: "user",
      provider: "entra",
      permissions: [],
      anonymous: false,
    },
    noAccess: false,
  });
  vi.stubGlobal("localStorage", { getItem: () => "{}" });

  function SignOutButton() {
    const { user, logout, isLoggingOut } = useAuth();
    return (
      user && (
        <Button $loading={isLoggingOut} onClick={logout}>
          Log out
        </Button>
      )
    );
  }

  render(
    <QueryClientProvider client={new QueryClient()}>
      <ThemeProvider theme={theme}>
        <AuthProvider>
          <SignOutButton />
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>,
  );
  return screen.findByRole("button", { name: "Log out" });
}

it("keeps sign-out in progress until navigation, and resets it on page restoration", async () => {
  const request = vi.fn(() => new Promise<never>(() => {}));
  vi.stubGlobal("navigator", { locks: { request } });
  const button = await renderSignOutButton();

  fireEvent.click(button);
  expect(button.getAttribute("aria-busy")).toBe("true");
  expect(button.textContent).toBe("Log out");
  fireEvent.click(button);
  expect(isSigningOut()).toBe(true);
  expect(request).toHaveBeenCalledTimes(1);

  fireEvent(window, new PageTransitionEvent("pageshow", { persisted: true }));
  expect(isSigningOut()).toBe(false);
  expect(button.getAttribute("aria-busy")).toBeNull();
});

it("clears the logout loading state and reports a sign-out failure", async () => {
  let rejectSignOut!: (error: Error) => void;
  vi.stubGlobal("navigator", {
    locks: {
      request: () =>
        new Promise<never>((_, reject) => (rejectSignOut = reject)),
    },
  });
  const errorToast = vi.spyOn(toast, "error").mockReturnValue("sign-out");
  const button = await renderSignOutButton();

  fireEvent.click(button);
  expect(button.getAttribute("aria-busy")).toBe("true");
  rejectSignOut(new Error("Cannot clear credentials"));

  await waitFor(() => expect(button.getAttribute("aria-busy")).toBeNull());
  expect(isSigningOut()).toBe(false);
  expect(errorToast).toHaveBeenCalledWith(
    "Could not sign you out. Please try again.",
    { id: "sign-out" },
  );
});
