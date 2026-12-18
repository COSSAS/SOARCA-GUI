// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { StrictMode } from "react";
import toast from "react-hot-toast";
import { createMemoryRouter, RouterProvider } from "react-router";
import { ThemeProvider } from "styled-components";
import { afterEach, expect, it, vi } from "vitest";

import { beginSignOut, isSigningOut } from "@/auth/oidc";
import { LogoutPage } from "@/pages/LogoutPage";
import { theme } from "@/theme";
import { PATHS } from "@/utils";

vi.mock("@/auth/oidc", () => ({
  beginSignOut: vi.fn(),
  isSigningOut: vi.fn(() => false),
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

function renderLogout(state: unknown) {
  const router = createMemoryRouter(
    [
      { path: "/editor", element: <p>Editor</p> },
      { path: PATHS.LOGOUT, element: <LogoutPage /> },
      { path: PATHS.BASE, element: <p>Home</p> },
    ],
    { initialEntries: ["/editor", { pathname: PATHS.LOGOUT, state }] },
  );
  render(
    <StrictMode>
      <ThemeProvider theme={theme}>
        <RouterProvider router={router} />
      </ThemeProvider>
    </StrictMode>,
  );
}

it("does not sign out when opened without the app's logout state", async () => {
  renderLogout(null);

  expect(await screen.findByText("Home")).toBeTruthy();
  expect(beginSignOut).not.toHaveBeenCalled();
});

it("starts one sign-out, also when effects run twice", () => {
  let started = false;
  vi.mocked(beginSignOut).mockImplementation(() => {
    started = true;
    return new Promise<never>(() => {});
  });
  vi.mocked(isSigningOut).mockImplementation(() => started);

  renderLogout({ signOut: true });

  expect(beginSignOut).toHaveBeenCalledTimes(1);
});

it("goes back to the previous page and reports a failed sign-out", async () => {
  let started = false;
  vi.mocked(beginSignOut).mockImplementation(async () => {
    started = true;
    await Promise.resolve();
    started = false;
    throw new Error("Cannot clear tokens");
  });
  vi.mocked(isSigningOut).mockImplementation(() => started);
  const errorToast = vi.spyOn(toast, "error").mockReturnValue("sign-out");

  renderLogout({ signOut: true });

  expect(await screen.findByText("Editor")).toBeTruthy();
  expect(beginSignOut).toHaveBeenCalledTimes(1);
  await waitFor(() =>
    expect(errorToast).toHaveBeenCalledWith(
      "Could not sign you out. Please try again.",
      { id: "sign-out" },
    ),
  );
});
