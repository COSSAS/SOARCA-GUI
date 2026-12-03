// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { AuthProvider } from "@/auth/AuthProvider";
import { useAuth } from "@/auth/AuthContext";
import { isSigningOut, resetSigningOut } from "@/auth/oidc";
import { loadSession } from "@/auth/session";

vi.mock("@/auth/session", () => ({ loadSession: vi.fn() }));

afterEach(() => {
  cleanup();
  resetSigningOut();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it("keeps sign-out in progress until navigation, and resets it on page restoration", async () => {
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
  const request = vi.fn(() => new Promise<never>(() => {}));
  vi.stubGlobal("navigator", { locks: { request } });

  function SignOutButton() {
    const { user, logout } = useAuth();
    return user && <button onClick={logout}>Log out</button>;
  }

  render(
    <QueryClientProvider client={new QueryClient()}>
      <AuthProvider>
        <SignOutButton />
      </AuthProvider>
    </QueryClientProvider>,
  );
  const button = await screen.findByRole("button", { name: "Log out" });
  fireEvent.click(button);
  fireEvent.click(button);
  expect(isSigningOut()).toBe(true);
  expect(request).toHaveBeenCalledTimes(1);

  fireEvent(window, new PageTransitionEvent("pageshow", { persisted: true }));
  expect(isSigningOut()).toBe(false);
});
