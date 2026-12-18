// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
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
import { AuthContext } from "@/auth/AuthContext";
import { STORED_RESOURCES_UNAVAILABLE_MESSAGE } from "@/auth/permissions";
import { theme } from "@/theme";
import type { MappingSource, Playbook } from "@/types";
import { createEmptyPlaybook } from "../model/edits";
import type { Issue } from "../model/rules";
import { cacao20 } from "../model/specs/cacao-2.0";
import { ExternalVariables } from "./ExternalVariables";
import { PanelFormContext } from "./panelForm";
import {
  WorkspaceContext,
  type WorkspaceChange,
} from "../../workspace/workspaceContext";

vi.mock("@/api/store", () => ({
  resolvePlaybook: vi.fn(),
  getSecrets: vi.fn(),
  getVariables: vi.fn(),
  getSecretVersions: vi.fn(),
  getVariableVersions: vi.fn(),
  createVariable: vi.fn(),
  updateVariableDescription: vi.fn(),
  updateVariableValue: vi.fn(),
}));
const features = vi.hoisted(() => ({ storedResources: true }));
vi.mock("@/auth/permissions", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/auth/permissions")>()),
  get STORED_RESOURCES_AVAILABLE() {
    return features.storedResources;
  },
}));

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

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  features.storedResources = true;
});

beforeEach(() => {
  vi.mocked(store.resolvePlaybook).mockResolvedValue({
    playbook_id: "playbook--test",
    ready: true,
    unmapped: [],
    variables: [],
  });
});

const variableFields =
  cacao20.playbookFields.find((field) => field.key === "playbook_variables")
    ?.entry ?? [];

const renderEditor = (
  playbook: Playbook,
  bindings: Record<string, MappingSource>,
  editing: boolean,
  change = vi.fn(),
  canEditMapping = true,
  mappingState: Partial<{
    canRead: boolean;
    known: boolean;
    loading: boolean;
    error: string;
    retry: () => void;
  }> = {},
  issues: Issue[] = [],
) =>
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
            isError: false,
            can: () => true,
            logout: vi.fn(),
            retry: vi.fn(),
          }}
        >
          <WorkspaceContext
            value={{
              editing,
              isNew: false,
              bindings,
              mapping: {
                canRead: true,
                canEdit: canEditMapping,
                loading: false,
                known: true,
                retry: vi.fn(),
                ...mappingState,
              },
              change,
              jsonDrafts: {},
              issues: [],
              setJsonDraft: vi.fn(),
            }}
          >
            <PanelFormContext
              value={{
                playbook,
                ownerId: "playbook",
                tab: "variables",
                issues,
                readOnly: !editing,
                jsonDrafts: {},
                setJsonDraft: vi.fn(),
              }}
            >
              <ExternalVariables playbook={playbook} fields={variableFields} />
            </PanelFormContext>
          </WorkspaceContext>
        </AuthContext.Provider>
      </ThemeProvider>
    </QueryClientProvider>,
  );

describe("ExternalVariables", () => {
  it("marks an external variable that has a blocking issue", () => {
    const playbook = {
      ...createEmptyPlaybook("cacao-2.0"),
      playbook_variables: { __host__: { type: "string", external: true } },
    };
    renderEditor(playbook, {}, true, vi.fn(), true, {}, [
      {
        field: "playbook_variables.__host__.type",
        message: "Type is required",
        blocking: true,
      },
    ]);
    expect(
      screen
        .getByRole("button", { name: "Edit external variable __host__" })
        .getAttribute("data-invalid"),
    ).toBe("true");
  });

  it("disables stored sources but keeps manual variables editable in preview mode", () => {
    features.storedResources = false;
    const change = vi.fn();
    const playbook = {
      ...createEmptyPlaybook("cacao-2.0"),
      playbook_variables: { __host__: { type: "string", external: true } },
    };
    renderEditor(playbook, {}, true, change, false, { canRead: false });
    for (const name of [
      "Add stored variable or secret",
      "Choose source for __host__",
    ]) {
      const button = screen.getByRole<HTMLButtonElement>("button", { name });
      expect(button.disabled).toBe(true);
      expect(button.title).toBe(STORED_RESOURCES_UNAVAILABLE_MESSAGE);
      fireEvent.click(button);
    }
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(
      screen.getByRole("button", { name: "Edit external variable __host__" }),
    );
    fireEvent.click(screen.getByRole("checkbox", { name: "Constant" }));
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));
    const action = change.mock.calls[0][0] as WorkspaceChange;
    expect(
      action.playbook?.(playbook).playbook_variables?.__host__.constant,
    ).toBe(true);
    expect(store.resolvePlaybook).not.toHaveBeenCalled();
    expect(store.getVariables).not.toHaveBeenCalled();
    expect(store.getSecrets).not.toHaveBeenCalled();
  });

  it("shows unmapped declarations and mapping status without exposing values", async () => {
    vi.mocked(store.getSecrets).mockResolvedValue([]);
    vi.mocked(store.getVariables).mockResolvedValue([]);
    vi.mocked(store.resolvePlaybook).mockResolvedValue({
      playbook_id: "playbook--test",
      ready: true,
      unmapped: [],
      variables: [
        {
          ref: "__token__",
          source: { secret: "api-token" },
          version: 3,
          status: "ok",
        },
      ],
    });
    const playbook = {
      ...createEmptyPlaybook("cacao-2.0"),
      id: "playbook--test",
      playbook_variables: {
        __token__: { type: "string", external: true, constant: true },
        __host__: { type: "string", external: true },
      },
    };
    renderEditor(playbook, { __token__: { secret: "api-token" } }, false);

    await waitFor(() =>
      expect(screen.getByText("api-token").getAttribute("title")).toContain(
        "The value can be read.",
      ),
    );
    expect(screen.queryByText("OK")).toBeNull();
    expect(screen.getByText("__host__")).toBeTruthy();
    expect(screen.queryByText("secret-value")).toBeNull();
    const table = screen.getByRole("table", { name: "External variables" });
    expect(
      within(table)
        .getAllByRole("columnheader")
        .map((cell) => cell.textContent),
    ).toEqual(["Name", "Source", "Type", ""]);
    expect(
      Array.from(screen.getByText("__token__").closest("tr")!.children)
        .slice(0, 3)
        .map((cell) => cell.textContent),
    ).toEqual(["__token__", "api-token", "string"]);
  });

  it("keeps check failures in the source tooltip without a status label", async () => {
    vi.mocked(store.resolvePlaybook).mockRejectedValue(new Error("down"));
    const playbook = {
      ...createEmptyPlaybook("cacao-2.0"),
      id: "playbook--test",
      playbook_variables: { __token__: { type: "string", external: true } },
    };
    renderEditor(playbook, { __token__: { secret: "api-token" } }, false);

    await waitFor(() =>
      expect(screen.getByText("api-token").getAttribute("title")).toContain(
        "SOARCA could not check this source.",
      ),
    );
    expect(screen.queryByText("Unknown")).toBeNull();
    expect(screen.queryByText("Checking")).toBeNull();
  });

  it("explains an omitted status for a saved source", async () => {
    const playbook = {
      ...createEmptyPlaybook("cacao-2.0"),
      id: "playbook--test",
      playbook_variables: { __token__: { type: "string", external: true } },
    };
    renderEditor(playbook, { __token__: { secret: "api-token" } }, false);

    await waitFor(() =>
      expect(screen.getByText("api-token").getAttribute("title")).toContain(
        "SOARCA did not return a status for this source.",
      ),
    );
  });

  it("does not show the saved source's status for a changed source", async () => {
    vi.mocked(store.resolvePlaybook).mockResolvedValue({
      playbook_id: "playbook--test",
      ready: true,
      unmapped: [],
      variables: [
        {
          ref: "__token__",
          source: { secret: "api-token" },
          version: 3,
          status: "ok",
        },
      ],
    });
    const playbook = {
      ...createEmptyPlaybook("cacao-2.0"),
      id: "playbook--test",
      playbook_variables: { __token__: { type: "string", external: true } },
    };
    renderEditor(playbook, { __token__: { variable: "other" } }, true);

    await waitFor(() =>
      expect(screen.getByText("other").getAttribute("title")).toContain(
        "checked after the playbook is saved",
      ),
    );
    expect(screen.queryByText("Unknown")).toBeNull();
    expect(screen.queryByText("OK")).toBeNull();
  });

  it("colours a missing source and explains it without a separate status label", async () => {
    vi.mocked(store.resolvePlaybook).mockResolvedValue({
      playbook_id: "playbook--test",
      ready: false,
      unmapped: [],
      variables: [
        { ref: "__token__", source: { secret: "missing" }, status: "missing" },
      ],
    });
    const playbook = {
      ...createEmptyPlaybook("cacao-2.0"),
      playbook_variables: { __token__: { type: "string", external: true } },
    };
    renderEditor(playbook, { __token__: { secret: "missing" } }, false);
    await waitFor(() =>
      expect(screen.getByText("missing").getAttribute("title")).toContain(
        "does not exist",
      ),
    );
    const source = screen.getByText("missing");
    expect(source.getAttribute("aria-label")).toContain("Missing");
    expect(screen.queryByText("Missing")).toBeNull();
  });

  it("creates an external declaration without writing to the store or requiring mapping permission", () => {
    const change = vi.fn();
    const playbook = createEmptyPlaybook("cacao-2.0");
    renderEditor(playbook, {}, true, change, false);
    expect(
      screen.queryByRole("button", { name: "Add stored variable or secret" }),
    ).toBeNull();
    fireEvent.click(
      screen.getByRole("button", { name: "New external variable" }),
    );
    fireEvent.change(screen.getByRole("textbox", { name: "Name" }), {
      target: { value: "host" },
    });
    fireEvent.click(screen.getByRole("checkbox", { name: "Constant" }));
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    const action = change.mock.calls[0][0] as WorkspaceChange;
    expect(
      action.playbook?.(playbook).playbook_variables?.__host__,
    ).toMatchObject({
      type: "string",
      external: true,
      constant: true,
    });
    expect(action.bindings).toBeUndefined();
    expect(store.createVariable).not.toHaveBeenCalled();
  });

  it("adds a collision-safe declaration and mapping with the stored variable type", async () => {
    vi.mocked(store.getVariables).mockResolvedValue([
      { name: "fw-api-user", type: "integer" },
    ] as Awaited<ReturnType<typeof store.getVariables>>);
    vi.mocked(store.getSecrets).mockResolvedValue([]);
    vi.mocked(store.getVariableVersions).mockResolvedValue([]);
    const change = vi.fn();
    const playbook: Playbook = {
      ...createEmptyPlaybook("cacao-2.0"),
      playbook_variables: { __fw_api_user__: { type: "string" } },
    };
    renderEditor(
      playbook,
      { __fw_api_user_2__: { secret: "old" } },
      true,
      change,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Add stored variable or secret" }),
    );
    await waitFor(() => expect(store.getVariables).toHaveBeenCalled());
    fireEvent.keyDown(
      screen.getByRole("combobox", { name: "Variable or secret" }),
      {
        key: "ArrowDown",
      },
    );
    fireEvent.click(await screen.findByText("Variable: fw-api-user (integer)"));
    expect(
      screen.getByRole<HTMLInputElement>("textbox", {
        name: "Playbook variable name",
      }).value,
    ).toBe("__fw_api_user_3__");
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    const { playbook: changePlaybook, bindings: changeBindings } = change.mock
      .calls[0][0] as WorkspaceChange;
    expect(
      changePlaybook?.(playbook).playbook_variables?.__fw_api_user_3__,
    ).toEqual({ type: "integer", external: true });
    expect(changeBindings?.({})).toEqual({
      __fw_api_user_3__: { variable: "fw-api-user" },
    });
  });

  it("applies an existing source without creating a resource or replacing the declaration", async () => {
    vi.mocked(store.getVariables).mockResolvedValue([]);
    vi.mocked(store.getSecrets).mockResolvedValue([
      {
        name: "webhook",
        kind: "url",
        description: "",
        version: 1,
        oldest_version: 1,
        created: "2026-01-01",
        modified: "2026-01-01",
      },
    ]);
    vi.mocked(store.getSecretVersions).mockResolvedValue([]);
    const change = vi.fn();
    renderEditor(
      {
        ...createEmptyPlaybook("cacao-2.0"),
        playbook_variables: { __url__: { type: "string", external: true } },
      },
      {},
      true,
      change,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Choose source for __url__" }),
    );
    fireEvent.keyDown(
      screen.getByRole("combobox", { name: "Variable or secret" }),
      {
        key: "ArrowDown",
      },
    );
    fireEvent.click(
      await screen.findByRole("option", { name: "Secret: webhook" }),
    );
    expect(change).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));
    const action = change.mock.calls[0][0] as WorkspaceChange;
    expect(action.playbook).toBeUndefined();
    expect(action.bindings?.({})).toEqual({ __url__: { secret: "webhook" } });
    expect(store.createVariable).not.toHaveBeenCalled();
  });

  it("applies a new stored variable only after creation succeeds", async () => {
    vi.mocked(store.getVariables).mockResolvedValue([]);
    vi.mocked(store.getSecrets).mockResolvedValue([]);
    vi.mocked(store.createVariable)
      .mockRejectedValueOnce(new Error("Variable could not be created"))
      .mockResolvedValueOnce({
        name: "fw-user",
        type: "string",
        value: "example",
        description: "",
        version: 1,
        oldest_version: 1,
        created: "2026-01-01",
        created_by: "identity--1",
        modified: "2026-01-01",
        modified_by: "identity--1",
      });
    const playbook = createEmptyPlaybook("cacao-2.0");
    const change = vi.fn();
    renderEditor(playbook, {}, true, change);
    fireEvent.click(
      screen.getByRole("button", { name: "Add stored variable or secret" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Create stored variable" }),
    );
    const form = within(screen.getByRole("dialog", { name: "New variable" }));
    fireEvent.change(form.getByRole("textbox", { name: "Name" }), {
      target: { value: "fw-user" },
    });
    fireEvent.change(form.getByRole("textbox", { name: "Value" }), {
      target: { value: "example" },
    });
    fireEvent.click(form.getByRole("button", { name: "Create" }));
    expect(await form.findByText("Variable could not be created")).toBeTruthy();
    expect(change).not.toHaveBeenCalled();
    fireEvent.click(form.getByRole("button", { name: "Create" }));
    await waitFor(() => expect(change).toHaveBeenCalledOnce());
    const action = change.mock.calls[0][0] as WorkspaceChange;
    expect(action.playbook?.(playbook).playbook_variables?.__fw_user__).toEqual(
      {
        type: "string",
        external: true,
      },
    );
    expect(action.bindings?.({})).toEqual({
      __fw_user__: { variable: "fw-user" },
    });
  });

  it("clears the mapped source when External is unchecked and applied", () => {
    const change = vi.fn();
    const playbook: Playbook = {
      ...createEmptyPlaybook("cacao-2.0"),
      playbook_variables: { __token__: { type: "string", external: true } },
    };
    renderEditor(
      playbook,
      { __token__: { secret: "api-token" } },
      true,
      change,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Edit external variable __token__" }),
    );
    fireEvent.click(screen.getByRole("checkbox", { name: "External" }));
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));
    const action = change.mock.calls[0][0] as WorkspaceChange;
    expect(action.bindings?.({ __token__: { secret: "api-token" } })).toEqual(
      {},
    );
  });

  it("hides the External checkbox when editing a mapped variable without mapping:write", () => {
    const playbook: Playbook = {
      ...createEmptyPlaybook("cacao-2.0"),
      playbook_variables: { __token__: { type: "string", external: true } },
    };
    renderEditor(
      playbook,
      { __token__: { secret: "api-token" } },
      true,
      vi.fn(),
      false,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Edit external variable __token__" }),
    );
    expect(screen.queryByRole("checkbox", { name: "External" })).toBeNull();
  });

  it.each([
    ["loading", { known: false, loading: true }],
    [
      "failed",
      { known: false, error: "Could not load stored resource mappings." },
    ],
  ])(
    "keeps a variable that may have a source while the mapping is %s",
    (_, mappingState) => {
      const playbook: Playbook = {
        ...createEmptyPlaybook("cacao-2.0"),
        playbook_variables: { __token__: { type: "string", external: true } },
      };
      renderEditor(playbook, {}, true, vi.fn(), false, mappingState);
      expect(
        screen.queryByRole("button", {
          name: "Remove external variable __token__",
        }),
      ).toBeNull();
      fireEvent.click(
        screen.getByRole("button", {
          name: "Edit external variable __token__",
        }),
      );
      expect(screen.queryByRole("checkbox", { name: "External" })).toBeNull();
    },
  );

  it("shows a failed mapping load as a warning with a retry", () => {
    const retry = vi.fn();
    const playbook: Playbook = {
      ...createEmptyPlaybook("cacao-2.0"),
      playbook_variables: { __token__: { type: "string", external: true } },
    };
    renderEditor(playbook, {}, true, vi.fn(), false, {
      known: false,
      error: "Could not load stored resource mappings.",
      retry,
    });
    expect(screen.getByRole("alert").textContent).toContain(
      "Could not load stored resource mappings.",
    );
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(retry).toHaveBeenCalled();
  });
});
