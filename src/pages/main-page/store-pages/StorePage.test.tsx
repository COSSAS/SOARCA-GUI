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
import toast from "react-hot-toast";
import { MemoryRouter } from "react-router";
import { ThemeProvider } from "styled-components";
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import {
  createVariable,
  deleteVariable,
  getSecretBackend,
  getCacaoResources,
  getCacaoFieldMapping,
  getSecrets,
  getSecretVersions,
  getVariableVersions,
  getVariables,
  updateVariableDescription,
  updateVariableValue,
} from "@/api/store";
import { AuthContext } from "@/auth/AuthContext";
import { Permissions, type Permission } from "@/auth/permissions";
import { theme } from "@/theme";
import type { CacaoResource, SecretMetadata, StoredVariable } from "@/types";

import { StorePage } from "./StorePage";

vi.mock("@/api/store", () => ({
  getVariables: vi.fn(),
  getSecrets: vi.fn(),
  getSecretBackend: vi.fn(),
  getSecretVersions: vi.fn(),
  getVariableVersions: vi.fn(),
  createVariable: vi.fn(),
  updateVariableValue: vi.fn(),
  updateVariableDescription: vi.fn(),
  deleteVariable: vi.fn(),
  getCacaoResources: vi.fn(),
  getCacaoFieldMapping: vi.fn(),
}));

const variable = (name: string, version: number): StoredVariable => ({
  name,
  version,
  type: "string",
  value: name,
  description: "",
  oldest_version: 1,
  created: "2026-01-01T00:00:00Z",
  modified: "2026-01-01T00:00:00Z",
  created_by: "identity--1",
  modified_by: "identity--1",
});
const secret: SecretMetadata = {
  name: "test-secret",
  kind: "token",
  description: "",
  version: 2,
  oldest_version: 1,
  created: "2026-01-01T00:00:00Z",
  modified: "2026-01-01T00:00:00Z",
};

function renderStore(path: string, permissions: Permission[]) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <ThemeProvider theme={theme}>
        <AuthContext
          value={{
            user: null,
            noAccess: false,
            isLoading: false,
            isError: false,
            can: (permission) => permissions.includes(permission),
            logout: vi.fn(),
            retry: vi.fn(),
          }}
        >
          <MemoryRouter initialEntries={[path]}>
            <StorePage />
          </MemoryRouter>
        </AuthContext>
      </ThemeProvider>
    </QueryClientProvider>,
  );
}

const chooseOption = (combobox: HTMLElement, optionName: string) => {
  fireEvent.keyDown(combobox, { key: "ArrowDown" });
  fireEvent.click(screen.getByRole("option", { name: optionName }));
};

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
  vi.resetAllMocks();
});

describe("Secrets and variables page", () => {
  it.each([
    {
      path: "/targets",
      type: "http-api",
      label: "target",
      permission: Permissions.TargetRead,
      write: Permissions.TargetWrite,
    },
    {
      path: "/authentication-info",
      type: "http-basic",
      label: "authentication",
      permission: Permissions.AuthenticationInfoRead,
      write: Permissions.AuthenticationInfoWrite,
    },
  ])(
    "opens a read-only $label even when editing is permitted",
    async ({ path, type, label, permission, write }) => {
      const resource: CacaoResource = {
        version: 2,
        modified: "2026-01-01",
        modified_by: "identity--1",
        object: { id: `${type}--1`, type, name: "Example resource" },
      };
      vi.mocked(getCacaoResources).mockResolvedValue([resource]);
      vi.mocked(getCacaoFieldMapping).mockResolvedValue(null);
      renderStore(path, [permission, write, Permissions.MappingWrite]);
      fireEvent.click(
        await screen.findByRole("button", { name: "Show Example resource" }),
      );
      const dialog = await screen.findByRole("dialog", {
        name: `View ${label}`,
      });
      expect(await within(dialog).findByText("Example resource")).toBeTruthy();
      expect(within(dialog).queryByRole("button", { name: "Save" })).toBeNull();
      expect(within(dialog).queryByRole("textbox")).toBeNull();
      fireEvent.click(within(dialog).getByRole("button", { name: "Close" }));
      expect(
        screen.getByRole("button", { name: "Edit Example resource" }),
      ).toBeTruthy();
      expect(screen.getByText("v2")).toBeTruthy();
      expect(
        screen.queryByRole("button", { name: /View history of/ }),
      ).toBeNull();
    },
  );

  it("sorts and searches variables, then switches to secret versions", async () => {
    vi.mocked(getVariables).mockResolvedValue([
      variable("zebra", 2),
      variable("alpha", 1),
    ]);
    vi.mocked(getSecrets).mockResolvedValue([secret]);
    vi.mocked(getSecretBackend).mockResolvedValue({
      type: "OpenBao",
      production: false,
      versioning: true,
      max_versions: 10,
      operations: ["list", "get"],
      kinds: ["token"],
    });
    vi.mocked(getSecretVersions).mockResolvedValue([
      { version: 2, created: secret.created, current: true },
      { version: 1, created: secret.created, destroyed: true },
    ]);
    renderStore("/variables", [
      Permissions.VariableRead,
      Permissions.VariableWrite,
      Permissions.SecretRead,
    ]);

    const table = await screen.findByRole("table", { name: "Variables" });
    expect(within(table).getAllByRole("row")[1].textContent).toContain("alpha");
    fireEvent.click(within(table).getByRole("button", { name: "Name" }));
    expect(within(table).getAllByRole("row")[1].textContent).toContain("zebra");
    fireEvent.change(
      screen.getByRole("searchbox", { name: "Search variables" }),
      { target: { value: "alpha" } },
    );
    expect(within(table).queryByText("zebra")).toBeNull();
    expect(screen.getByText("1 result")).toBeTruthy();

    fireEvent.click(screen.getByRole("link", { name: "Secrets" }));
    const secretsTable = await screen.findByRole("table", { name: "Secrets" });
    fireEvent.change(
      screen.getByRole("combobox", { name: "Filter secrets by type" }),
      { target: { value: "token" } },
    );
    expect(within(secretsTable).getByText("test-secret")).toBeTruthy();
    expect(getSecretVersions).not.toHaveBeenCalled();
    const history = screen.getByRole("button", {
      name: "View history of test-secret",
    });
    fireEvent.click(history);
    const versionList = await screen.findByRole("list", {
      name: "Versions of test-secret",
    });
    expect(
      within(versionList)
        .getAllByRole("listitem")
        .map((item) => item.textContent?.match(/v\d+/)?.[0]),
    ).toEqual(["v1", "v2"]);
    fireEvent.click(history);
    expect(
      screen.queryByRole("list", { name: "Versions of test-secret" }),
    ).toBeNull();
  });

  it("only shows permitted tabs and write actions", async () => {
    vi.mocked(getVariables).mockResolvedValue([variable("alpha", 2)]);
    renderStore("/variables", [Permissions.VariableRead]);
    expect(
      await screen.findByRole("table", { name: "Variables" }),
    ).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Secrets" })).toBeNull();
    expect(screen.queryByRole("button", { name: "New" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Edit alpha" })).toBeNull();
    expect(
      screen.getByRole("button", { name: "View history of alpha" }),
    ).toBeTruthy();
  });

  it("copies the complete variable value, including an empty value", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", {
      ...navigator,
      clipboard: { writeText },
    });
    vi.mocked(getVariables).mockResolvedValue([
      { ...variable("long", 1), value: "https://example.org/a/long/value" },
      { ...variable("empty", 1), value: "" },
    ]);
    renderStore("/variables", [Permissions.VariableRead]);

    fireEvent.click(
      await screen.findByRole("button", { name: "Copy value of long" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Copy value of empty" }),
    );
    await waitFor(() => {
      expect(writeText).toHaveBeenNthCalledWith(
        1,
        "https://example.org/a/long/value",
      );
      expect(writeText).toHaveBeenNthCalledWith(2, "");
    });
  });

  it("reveals and hides a variable and its history together", async () => {
    const current = { ...variable("alpha", 2), value: "current-value" };
    vi.mocked(getVariables).mockResolvedValue([
      current,
      { ...variable("beta", 1), value: "other-value" },
    ]);
    vi.mocked(getVariableVersions).mockResolvedValue([
      {
        version: 1,
        value: "previous-value",
        created: current.created,
        created_by: current.created_by,
      },
      {
        version: 2,
        value: current.value,
        created: current.created,
        created_by: current.created_by,
        current: true,
      },
    ]);
    renderStore("/variables", [Permissions.VariableRead]);

    const table = await screen.findByRole("table", { name: "Variables" });
    expect(table.textContent).not.toContain("current-value");
    fireEvent.click(
      screen.getByRole("button", { name: "View history of alpha" }),
    );
    const history = await screen.findByRole("list", {
      name: "Versions of alpha",
    });
    expect(history.textContent).not.toContain("previous-value");
    expect(history.textContent).not.toContain("current-value");
    fireEvent.click(
      screen.getByRole("button", {
        name: "Reveal values of alpha",
      }),
    );
    expect(within(history).getByText("previous-value")).toBeTruthy();
    expect(within(history).getByText("current-value")).toBeTruthy();
    expect(within(table).getAllByText("current-value")).toHaveLength(2);
    expect(table.textContent).not.toContain("other-value");
    fireEvent.click(
      screen.getByRole("button", { name: "Hide values of alpha" }),
    );
    expect(history.textContent).not.toContain("previous-value");
    expect(table.textContent).not.toContain("current-value");
  });

  it("filters variables by type together with search and can clear the filter", async () => {
    vi.mocked(getVariables).mockResolvedValue([
      variable("alpha", 1),
      { ...variable("beta", 1), type: "integer", value: "2" },
      { ...variable("gamma", 1), type: "integer", value: "3" },
    ]);
    renderStore("/variables", [Permissions.VariableRead]);
    const table = await screen.findByRole("table", { name: "Variables" });
    const filter = screen.getByRole("combobox", {
      name: "Filter variables by type",
    });
    chooseOption(filter, "integer");
    expect(within(table).queryByText("alpha")).toBeNull();
    expect(within(table).getByText("beta")).toBeTruthy();
    expect(screen.getByText("2 results")).toBeTruthy();

    fireEvent.change(
      screen.getByRole("searchbox", { name: "Search variables" }),
      { target: { value: "alpha" } },
    );
    expect(screen.getByText("No variables match the filters")).toBeTruthy();
    fireEvent.keyDown(filter, { key: "Backspace" });
    expect(within(table).getAllByRole("row")[1].textContent).toContain("alpha");
    expect(screen.getByText("1 result")).toBeTruthy();
  });

  it("shows only the secrets tab for users without variable access and supports filtering invalid secrets", async () => {
    vi.mocked(getSecrets).mockResolvedValue([
      secret,
      { ...secret, name: "broken-secret", kind: "invalid" },
    ]);
    vi.mocked(getSecretBackend).mockResolvedValue({
      type: "OpenBao",
      production: false,
      versioning: true,
      max_versions: 10,
      operations: ["list", "get"],
      kinds: ["token"],
    });
    renderStore("/secrets", [Permissions.SecretRead]);
    const table = await screen.findByRole("table", { name: "Secrets" });
    expect(screen.queryByRole("link", { name: "Variables" })).toBeNull();
    expect(getVariables).not.toHaveBeenCalled();

    const filter = screen.getByRole("combobox", {
      name: "Filter secrets by type",
    });
    chooseOption(filter, "invalid");
    expect(within(table).getByText("broken-secret")).toBeTruthy();
    expect(within(table).queryByText("test-secret")).toBeNull();
  });

  it("shows a retryable error instead of an empty table", async () => {
    vi.mocked(getVariables).mockRejectedValue(new Error("offline"));
    renderStore("/variables", [Permissions.VariableRead]);
    expect(await screen.findByText(/Could not load variables/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
    expect(screen.queryByText("No variables stored")).toBeNull();
  });

  it("keeps the expanded secret with its row when sorting and reports failed history requests", async () => {
    vi.mocked(getSecrets).mockResolvedValue([
      secret,
      { ...secret, name: "another" },
    ]);
    vi.mocked(getSecretBackend).mockResolvedValue({
      type: "OpenBao",
      production: false,
      versioning: true,
      max_versions: 10,
      operations: ["list", "get"],
      kinds: ["token"],
    });
    vi.mocked(getSecretVersions)
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce([
        { version: 1, created: secret.created, destroyed: true },
      ]);
    renderStore("/secrets", [Permissions.SecretRead]);
    const table = await screen.findByRole("table", { name: "Secrets" });
    fireEvent.click(
      within(table).getByRole("button", {
        name: "View history of test-secret",
      }),
    );
    expect(await screen.findByText(/Could not load the versions/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    const timeline = await screen.findByRole("list", {
      name: "Versions of test-secret",
    });
    fireEvent.click(within(table).getByRole("button", { name: "Name" }));
    expect(
      timeline.closest("tr")?.previousElementSibling?.textContent,
    ).toContain("test-secret");
    expect(getSecretVersions).toHaveBeenCalledWith("test-secret");
  });

  it("restores a variable version from the history and hides restore without permission", async () => {
    const current = variable("alpha", 2);
    const versions = [
      {
        version: 1,
        value: "old",
        created: current.created,
        created_by: "identity--1",
      },
      {
        version: 2,
        value: current.value,
        created: current.created,
        created_by: "identity--1",
        current: true,
      },
    ];
    vi.mocked(getVariables).mockResolvedValue([current]);
    vi.mocked(getVariableVersions).mockResolvedValue(versions);
    vi.mocked(updateVariableValue).mockResolvedValue({
      ...current,
      version: 3,
      value: "old",
    });
    const page = renderStore("/variables", [
      Permissions.VariableRead,
      Permissions.VariableWrite,
    ]);
    fireEvent.click(
      await screen.findByRole("button", { name: "View history of alpha" }),
    );
    const restore = await screen.findByRole("button", {
      name: "Restore version 1 of alpha",
    });
    fireEvent.click(restore);
    await waitFor(() =>
      expect(updateVariableValue).toHaveBeenCalledWith("alpha", 2, "old"),
    );
    page.unmount();
    renderStore("/variables", [Permissions.VariableRead]);
    fireEvent.click(
      await screen.findByRole("button", { name: "View history of alpha" }),
    );
    expect(
      await screen.findByRole("list", { name: "Versions of alpha" }),
    ).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "Restore version 1 of alpha" }),
    ).toBeNull();
  });

  it("creates a variable and validates name and typed values", async () => {
    vi.mocked(getVariables).mockResolvedValue([]);
    vi.mocked(createVariable).mockResolvedValue({
      ...variable("fw-token", 1),
      type: "dictionary",
      value: '{"key": "val"}',
    });
    renderStore("/variables", [
      Permissions.VariableRead,
      Permissions.VariableWrite,
    ]);

    fireEvent.click(await screen.findByRole("button", { name: "New" }));
    const dialog = screen.getByRole("dialog", { name: "New variable" });
    const createBtn = within(dialog).getByRole("button", { name: "Create" });
    expect(createBtn.hasAttribute("disabled")).toBe(true);

    fireEvent.change(within(dialog).getByLabelText(/^Name/), {
      target: { value: "Bad Name!" },
    });
    expect(
      within(dialog).getByText(/Use lowercase letters, digits/),
    ).toBeTruthy();
    expect(createBtn.hasAttribute("disabled")).toBe(true);

    fireEvent.change(within(dialog).getByLabelText(/^Name/), {
      target: { value: "fw-token" },
    });
    chooseOption(within(dialog).getByLabelText("Type"), "bool");
    // Boolean values must be explicitly chosen before creating.
    expect(createBtn.hasAttribute("disabled")).toBe(true);

    chooseOption(within(dialog).getByLabelText("Type"), "dictionary");
    fireEvent.change(within(dialog).getByLabelText(/^Value/), {
      target: { value: "[1, 2]" },
    });
    expect(within(dialog).getByText(/valid JSON object/)).toBeTruthy();
    expect(createBtn.hasAttribute("disabled")).toBe(true);

    fireEvent.change(within(dialog).getByLabelText(/^Value/), {
      target: { value: '{"key": "val"}' },
    });
    expect(createBtn.hasAttribute("disabled")).toBe(false);
    fireEvent.submit(createBtn.closest("form")!);

    await waitFor(() =>
      expect(createVariable).toHaveBeenCalledWith({
        name: "fw-token",
        type: "dictionary",
        value: '{"key": "val"}',
        description: "",
      }),
    );
  });

  it("saves the description, reports a partial save, and retries only the value", async () => {
    const toastError = vi.spyOn(toast, "error");
    const initial = variable("alpha", 2);
    const afterDesc = { ...initial, description: "new", version: 3 };
    vi.mocked(getVariables)
      .mockResolvedValueOnce([initial])
      .mockResolvedValueOnce([afterDesc]);
    vi.mocked(updateVariableDescription).mockResolvedValue(afterDesc);
    vi.mocked(updateVariableValue)
      .mockRejectedValueOnce(new Error("Conflict"))
      .mockResolvedValueOnce({ ...afterDesc, version: 4, value: "beta" });

    renderStore("/variables", [
      Permissions.VariableRead,
      Permissions.VariableWrite,
    ]);

    fireEvent.click(await screen.findByRole("button", { name: "Edit alpha" }));
    fireEvent.change(screen.getByLabelText("Value"), {
      target: { value: "beta" },
    });
    fireEvent.change(screen.getByLabelText("Description"), {
      target: { value: "new" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(toastError).toHaveBeenCalledWith(
        expect.stringMatching(
          /^The description was saved, but the value was not\. /,
        ),
      ),
    );
    expect(updateVariableDescription).toHaveBeenCalledTimes(1);
    expect(updateVariableValue).toHaveBeenCalledWith("alpha", 2, "beta");

    const dialog = screen.getByRole("dialog", { name: "Edit variable" });
    await waitFor(() =>
      expect(
        within(dialog)
          .getByRole("button", { name: "Save" })
          .hasAttribute("disabled"),
      ).toBe(false),
    );
    fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(updateVariableValue).toHaveBeenCalledWith("alpha", 3, "beta"),
    );
    expect(updateVariableDescription).toHaveBeenCalledTimes(1);
  });

  it("deletes a variable after confirmation", async () => {
    vi.mocked(getVariables).mockResolvedValue([variable("alpha", 1)]);
    vi.mocked(deleteVariable).mockResolvedValue(undefined);
    renderStore("/variables", [
      Permissions.VariableRead,
      Permissions.VariableWrite,
    ]);

    fireEvent.click(
      await screen.findByRole("button", { name: "Delete alpha" }),
    );
    const confirm = screen.getByRole("dialog");
    fireEvent.click(within(confirm).getByRole("button", { name: "Delete" }));

    await waitFor(() => expect(deleteVariable).toHaveBeenCalledWith("alpha"));
  });

  it("hides variable history when only one version is retained, but keeps single-version secrets expandable", async () => {
    vi.mocked(getVariables).mockResolvedValue([
      variable("first", 1),
      { ...variable("pruned", 4), oldest_version: 4 },
      { ...variable("multiple", 5), oldest_version: 4 },
    ]);
    vi.mocked(getSecrets).mockResolvedValue([
      { ...secret, name: "first", version: 1 },
      { ...secret, name: "pruned", version: 4, oldest_version: 4 },
    ]);
    renderStore("/variables", [
      Permissions.VariableRead,
      Permissions.SecretRead,
    ]);
    await screen.findByRole("table", { name: "Variables" });
    expect(
      screen.queryByRole("button", { name: "View history of first" }),
    ).toBeNull();
    expect(
      screen.queryByRole("button", { name: "View history of pruned" }),
    ).toBeNull();
    expect(
      screen.getByRole("button", { name: "View history of multiple" }),
    ).toBeTruthy();

    cleanup();
    renderStore("/secrets", [Permissions.VariableRead, Permissions.SecretRead]);
    await screen.findByRole("table", { name: "Secrets" });
    expect(
      screen.getByRole("button", { name: "View history of first" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "View history of pruned" }),
    ).toBeTruthy();
  });
});
