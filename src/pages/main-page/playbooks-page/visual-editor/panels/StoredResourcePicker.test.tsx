// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { ThemeProvider } from "styled-components";
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import * as store from "@/api/store";
import { ApiError } from "@/api/utils";
import { AuthContext } from "@/auth/AuthContext";
import {
  Permissions,
  STORED_RESOURCES_UNAVAILABLE_MESSAGE,
  type Permission,
} from "@/auth/permissions";
import { theme } from "@/theme";
import type { CacaoResource } from "@/types";

import { createEmptyPlaybook } from "../model/edits";
import { PanelFormContext } from "./panelForm";
import { StoredResourceButton } from "./StoredResourcePicker";
import {
  WorkspaceContext,
  type WorkspaceChange,
} from "../../workspace/workspaceContext";

vi.mock("@/api/store", () => ({
  getCacaoResources: vi.fn(),
  getCacaoResource: vi.fn(),
}));
const features = vi.hoisted(() => ({ storedResources: true }));
vi.mock("@/auth/permissions", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/auth/permissions")>()),
  get STORED_RESOURCES_AVAILABLE() {
    return features.storedResources;
  },
}));

const auth: CacaoResource<"authentication-info"> = {
  version: 1,
  modified: "2026-01-01",
  modified_by: "identity--1",
  object: {
    id: "http-basic--1",
    type: "http-basic",
    name: "Account",
    user_id: "",
    password: "",
  },
};
const target: CacaoResource<"target"> = {
  version: 1,
  modified: "2026-01-01",
  modified_by: "identity--1",
  object: {
    id: "http-api--1",
    type: "http-api",
    name: "Firewall",
    authentication_info: auth.object.id,
  },
};
const playbook = createEmptyPlaybook("cacao-2.0");

const renderPicker = (permissions: Permission[], draft = playbook) => {
  const change = vi.fn();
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
          <WorkspaceContext
            value={{
              editing: true,
              isNew: false,
              bindings: {},
              mapping: {
                canRead: true,
                canEdit: true,
                loading: false,
                known: true,
                retry: vi.fn(),
              },
              issues: [],
              change,
              jsonDrafts: {},
              setJsonDraft: vi.fn(),
            }}
          >
            <PanelFormContext
              value={{
                playbook: draft,
                ownerId: "playbook",
                tab: "resources",
                issues: [],
                readOnly: false,
                jsonDrafts: {},
                setJsonDraft: vi.fn(),
              }}
            >
              <StoredResourceButton kind="target" />
            </PanelFormContext>
          </WorkspaceContext>
        </AuthContext.Provider>
      </ThemeProvider>
    </QueryClientProvider>,
  );
  return change;
};

const selectTarget = async () => {
  fireEvent.click(screen.getByRole("button", { name: "Add stored target" }));
  const select = await screen.findByRole("combobox", { name: "Stored target" });
  await waitFor(() => expect(store.getCacaoResources).toHaveBeenCalled());
  fireEvent.keyDown(select, { key: "ArrowDown" });
  fireEvent.click(
    await screen.findByRole("option", { name: "Firewall (http-api)" }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Add" }));
};

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute("open");
  };
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});

beforeEach(() => {
  vi.mocked(store.getCacaoResources).mockResolvedValue([target]);
  vi.mocked(store.getCacaoResource).mockImplementation(async (kind) =>
    kind === "target" ? target : auth,
  );
});
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  features.storedResources = true;
});

describe("StoredResourcePicker", () => {
  it.each([{ permissions: [] }, { permissions: Object.values(Permissions) }])(
    "disables stored resources with an explanation in preview mode ($permissions)",
    ({ permissions }) => {
      features.storedResources = false;
      renderPicker(permissions);
      const button = screen.getByRole<HTMLButtonElement>("button", {
        name: "Add stored target",
      });
      expect(button.disabled).toBe(true);
      expect(button.title).toBe(STORED_RESOURCES_UNAVAILABLE_MESSAGE);
      fireEvent.click(button);
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(store.getCacaoResources).not.toHaveBeenCalled();
      expect(store.getCacaoResource).not.toHaveBeenCalled();
    },
  );

  it("adds a target and its stored authentication together", async () => {
    const change = renderPicker([Permissions.TargetRead]);
    await selectTarget();
    await waitFor(() => expect(change).toHaveBeenCalledOnce());
    const action = change.mock.calls[0][0] as WorkspaceChange;
    const draft = action.playbook?.(playbook);
    expect(draft?.target_definitions?.[target.object.id]).toEqual(
      target.object,
    );
    expect(draft?.authentication_info_definitions?.[auth.object.id]).toEqual(
      auth.object,
    );
  });

  it("keeps the playbook's authentication copy when the stored one is not found", async () => {
    const draft = {
      ...playbook,
      authentication_info_definitions: { [auth.object.id]: auth.object },
    };
    vi.mocked(store.getCacaoResource).mockImplementation(async (kind) => {
      if (kind === "target") return target;
      throw new ApiError(404, {
        status: 404,
        "original-call": "/api/authentication-info/http-basic--1",
        message: "Not found",
      });
    });
    const change = renderPicker([Permissions.TargetRead], draft);
    await selectTarget();
    await waitFor(() => expect(change).toHaveBeenCalledOnce());
    const action = change.mock.calls[0][0] as WorkspaceChange;
    const next = action.playbook?.(draft);
    expect(next?.target_definitions?.[target.object.id]).toEqual(target.object);
    expect(next?.authentication_info_definitions).toEqual(
      draft.authentication_info_definitions,
    );
  });

  it.each([403, 500, 0])(
    "shows an authentication lookup failure with status %s even when a copy exists",
    async (status) => {
      vi.mocked(store.getCacaoResource).mockImplementation(async (kind) => {
        if (kind === "target") return target;
        throw new ApiError(status, {
          status,
          "original-call": "/api/authentication-info/http-basic--1",
          message: "Could not fetch authentication",
        });
      });
      const change = renderPicker([Permissions.TargetRead], {
        ...playbook,
        authentication_info_definitions: { [auth.object.id]: auth.object },
      });
      await selectTarget();
      expect(
        await screen.findByText("Could not fetch authentication"),
      ).toBeTruthy();
      expect(change).not.toHaveBeenCalled();
      expect(
        screen.getByRole("dialog", { name: "Add stored target" }),
      ).toBeTruthy();
    },
  );

  it("reports missing stored authentication when the playbook has no copy", async () => {
    vi.mocked(store.getCacaoResource).mockImplementation(async (kind) => {
      if (kind === "target") return target;
      throw new ApiError(404, {
        status: 404,
        "original-call": "/api/authentication-info/http-basic--1",
        message: "Authentication not found",
      });
    });
    const change = renderPicker([Permissions.TargetRead]);
    await selectTarget();
    expect(await screen.findByText("Authentication not found")).toBeTruthy();
    expect(change).not.toHaveBeenCalled();
  });
});
