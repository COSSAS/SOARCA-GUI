// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import {
  createMemoryRouter,
  Outlet,
  RouterProvider,
  useLocation,
} from "react-router";
import { ThemeProvider } from "styled-components";
import { afterAll, afterEach, beforeAll, expect, it, vi } from "vitest";

import { routes } from "@/App";
import { AuthProvider } from "@/auth/AuthProvider";
import { useAuth } from "@/auth/AuthContext";
import { beginSignOut, isSigningOut, resetSigningOut } from "@/auth/oidc";
import { loadSession } from "@/auth/session";
import { Button } from "@/components/Button";
import { useUnsavedChanges } from "@/pages/main-page/playbooks-page/workspace/useUnsavedChanges";
import { theme } from "@/theme";
import { PATHS } from "@/utils";

vi.mock("@/auth/session", () => ({ loadSession: vi.fn() }));

const originalShowModal = HTMLDialogElement.prototype.showModal;
const originalClose = HTMLDialogElement.prototype.close;

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute("open");
  };
});

afterAll(() => {
  HTMLDialogElement.prototype.showModal = originalShowModal;
  HTMLDialogElement.prototype.close = originalClose;
});

afterEach(() => {
  cleanup();
  resetSigningOut();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

function EditorWithUnsavedChanges() {
  const { user, logout } = useAuth();
  const { leaveDialog } = useUnsavedChanges(true);
  return (
    user && (
      <>
        <Button onClick={logout}>Log out</Button>
        {leaveDialog}
      </>
    )
  );
}

function SignOutTarget() {
  const state: unknown = useLocation().state;
  return <p>Signing out {JSON.stringify(state)}</p>;
}

function renderApp() {
  vi.mocked(loadSession).mockResolvedValue({
    user: {
      subject: "user",
      provider: "entra",
      permissions: [],
      anonymous: false,
    },
    noAccess: false,
  });
  const router = createMemoryRouter([
    {
      path: "*",
      element: (
        <AuthProvider>
          <Outlet />
        </AuthProvider>
      ),
      children: [
        { index: true, element: <EditorWithUnsavedChanges /> },
        { path: PATHS.LOGOUT.slice(1), element: <SignOutTarget /> },
      ],
    },
  ]);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ThemeProvider theme={theme}>
        <RouterProvider router={router} />
      </ThemeProvider>
    </QueryClientProvider>,
  );
}

it.each(["No access to SOARCA", "Sign-in unavailable"])(
  "keeps the shell and status polling off the %s screen",
  async (message) => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    if (message === "Sign-in unavailable")
      vi.mocked(loadSession).mockRejectedValueOnce(new Error("Offline"));
    else
      vi.mocked(loadSession).mockResolvedValueOnce({
        user: null,
        noAccess: true,
      });

    const router = createMemoryRouter(routes, {
      initialEntries: [PATHS.DASHBOARD],
    });
    render(
      <QueryClientProvider client={new QueryClient()}>
        <ThemeProvider theme={theme}>
          <RouterProvider router={router} />
        </ThemeProvider>
      </QueryClientProvider>,
    );
    expect(screen.getByRole("status", { name: "Loading page" })).toBeTruthy();
    expect(await screen.findByText(message)).toBeTruthy();
    expect(screen.queryByRole("navigation")).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  },
);

it("asks before logging out of a page with unsaved changes", async () => {
  renderApp();

  fireEvent.click(await screen.findByRole("button", { name: "Log out" }));
  fireEvent.click(await screen.findByRole("button", { name: "Stay" }));
  expect(screen.getByRole("button", { name: "Log out" })).toBeTruthy();
  expect(screen.queryByText(/Signing out/)).toBeNull();

  fireEvent.click(screen.getByRole("button", { name: "Log out" }));
  fireEvent.click(await screen.findByRole("button", { name: "Leave" }));
  expect(await screen.findByText('Signing out {"signOut":true}')).toBeTruthy();
});

it("resets sign-out when the page is restored from the back-forward cache", async () => {
  renderApp();
  await screen.findByRole("button", { name: "Log out" });
  vi.stubGlobal("navigator", {
    locks: { request: () => new Promise<never>(() => {}) },
  });
  vi.stubGlobal("localStorage", { getItem: () => "{}" });
  // A sign-out that never finishes, as when the browser has already left.
  void beginSignOut();
  expect(isSigningOut()).toBe(true);

  fireEvent(window, new PageTransitionEvent("pageshow", { persisted: true }));
  expect(isSigningOut()).toBe(false);
});
