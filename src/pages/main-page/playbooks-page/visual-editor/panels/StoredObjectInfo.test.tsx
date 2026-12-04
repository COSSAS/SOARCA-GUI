// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { ThemeProvider } from "styled-components";
import { afterEach, expect, it, vi } from "vitest";

import { getCacaoResource } from "@/api/store";
import { ApiError } from "@/api/utils";
import { AuthContext } from "@/auth/AuthContext";
import { Permissions, type Permission } from "@/auth/permissions";
import { theme } from "@/theme";
import type { CacaoResource } from "@/types";

import { StoredObjectInfo } from "./StoredObjectInfo";

vi.mock("@/api/store", () => ({ getCacaoResource: vi.fn() }));
const features = vi.hoisted(() => ({ storedResources: true }));
vi.mock("@/auth/permissions", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/auth/permissions")>()),
  get STORED_RESOURCES_AVAILABLE() {
    return features.storedResources;
  },
}));

const resource: CacaoResource<"target"> = {
  version: 1,
  modified: "2026-01-01",
  modified_by: "identity--1",
  object: { id: "http-api--1", type: "http-api", name: "Firewall" },
};

const renderInfo = (permissions: Permission[] = [Permissions.TargetRead]) =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <ThemeProvider theme={theme}>
        <AuthContext.Provider
          value={{
            user: null,
            noAccess: false,
            isLoading: false,
            isLoggingOut: false,
            isError: false,
            can: (permission) => permissions.includes(permission),
            logout: vi.fn(),
            retry: vi.fn(),
          }}
        >
          <MemoryRouter>
            <StoredObjectInfo kind="target" id={resource.object.id} />
          </MemoryRouter>
        </AuthContext.Provider>
      </ThemeProvider>
    </QueryClientProvider>,
  );

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  features.storedResources = true;
});

it("does not check or advertise stored resources while integration is disabled", () => {
  features.storedResources = false;
  renderInfo(Object.values(Permissions));
  expect(screen.queryByRole("status")).toBeNull();
  expect(screen.queryByRole("alert")).toBeNull();
  expect(getCacaoResource).not.toHaveBeenCalled();
});

it("says the stored-resource check is unavailable without read permission", () => {
  renderInfo([]);
  expect(screen.getByRole("alert").textContent).toContain(
    "You do not have permission to check",
  );
  expect(getCacaoResource).not.toHaveBeenCalled();
});

it("only hides the notice when the backend confirms the resource is not found", async () => {
  vi.mocked(getCacaoResource).mockRejectedValue(
    new ApiError(404, {
      status: 404,
      "original-call": "/api/target/http-api--1",
      message: "Not found",
    }),
  );
  renderInfo();
  await waitFor(() => expect(getCacaoResource).toHaveBeenCalled());
  expect(screen.queryByRole("status")).toBeNull();
  expect(screen.queryByRole("alert")).toBeNull();
  expect(screen.queryByRole("link", { name: "Open Resources" })).toBeNull();
});

it.each([403, 500, 0])(
  "shows a failed lookup with status %s and allows retrying",
  async (status) => {
    vi.mocked(getCacaoResource)
      .mockRejectedValueOnce(
        new ApiError(status, {
          status,
          "original-call": "/api/target/http-api--1",
          message: "Could not check this resource",
        }),
      )
      .mockResolvedValue(resource);
    renderInfo();
    expect(screen.queryByRole("status")).toBeNull();
    expect((await screen.findByRole("alert")).textContent).toContain(
      "Could not check this resource",
    );
    expect(screen.queryByRole("link", { name: "Open Resources" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(
      await screen.findByRole("link", { name: "Open Resources" }),
    ).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(getCacaoResource).toHaveBeenCalledTimes(2);
  },
);
