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
import toast from "react-hot-toast";
import {
  afterAll,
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
import { Permissions, type Permission } from "@/auth/permissions";
import { theme } from "@/theme";
import type { CacaoResource, SecretMetadata } from "@/types";

import { CacaoResourceModal } from "./CacaoResourceModal";

vi.mock("@/api/store", () => ({
  getCacaoResources: vi.fn(),
  getCacaoFieldMapping: vi.fn(),
  getCacaoResource: vi.fn(),
  createCacaoResource: vi.fn(),
  updateCacaoResource: vi.fn(),
  saveCacaoFieldMapping: vi.fn(),
  getVariables: vi.fn(),
  getSecrets: vi.fn(),
  getVariableVersions: vi.fn(),
  getSecretVersions: vi.fn(),
}));

vi.mock("react-hot-toast", () => ({
  default: { success: vi.fn(), error: vi.fn() },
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
    address: { url: ["https://example.org"], ipv4: ["192.0.2.1"] },
    agent_target_extensions: { custom: { enabled: true } },
    authentication_info: auth.object.id,
  },
};
const secret: SecretMetadata = {
  name: "webhook",
  kind: "url",
  description: "",
  version: 1,
  oldest_version: 1,
  created: "2026-01-01",
  modified: "2026-01-01",
};

const renderModal = (
  kind: "authentication-info" | "target",
  permissions: Permission[],
  resource?: CacaoResource,
) => {
  const onClose = vi.fn();
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <ThemeProvider theme={theme}>
        <AuthContext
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
          <CacaoResourceModal
            kind={kind}
            resource={resource}
            onClose={onClose}
          />
        </AuthContext>
      </ThemeProvider>
    </QueryClientProvider>,
  );
  return onClose;
};

const originalShowModal = HTMLDialogElement.prototype.showModal;
const originalClose = HTMLDialogElement.prototype.close;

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

afterAll(() => {
  HTMLDialogElement.prototype.showModal = originalShowModal;
  HTMLDialogElement.prototype.close = originalClose;
});

beforeEach(() => {
  vi.mocked(store.getCacaoResources).mockResolvedValue([auth]);
  vi.mocked(store.getCacaoFieldMapping).mockResolvedValue(null);
  vi.mocked(store.getVariables).mockResolvedValue([]);
  vi.mocked(store.getSecrets).mockResolvedValue([secret]);
  vi.mocked(store.getSecretVersions).mockResolvedValue([
    { version: 1, created: secret.created, current: true },
  ]);
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe("CacaoResourceModal", () => {
  it("shows type-specific authentication fields when creating", async () => {
    renderModal("authentication-info", [
      Permissions.AuthenticationInfoRead,
      Permissions.AuthenticationInfoWrite,
      Permissions.MappingWrite,
      Permissions.SecretRead,
    ]);
    expect(screen.getByRole("combobox", { name: "User ID" })).toBeTruthy();
    fireEvent.keyDown(screen.getByRole("combobox", { name: "Type" }), {
      key: "ArrowDown",
    });
    fireEvent.click(await screen.findByRole("option", { name: "oauth2" }));
    expect(screen.getByRole("combobox", { name: "Token" })).toBeTruthy();
    expect(screen.getByRole("combobox", { name: "OAuth header" })).toBeTruthy();
    expect(screen.queryByRole("combobox", { name: "User ID" })).toBeNull();
  });

  it("shows source names but no required marks in read-only mode", async () => {
    vi.mocked(store.getCacaoFieldMapping).mockResolvedValue({
      version: 1,
      modified: "2026-01-01",
      modified_by: "identity--1",
      fields: {
        user_id: { variable: "username", status: "ok" },
        password: { secret: "password", status: "ok" },
      },
    });
    renderModal(
      "authentication-info",
      [Permissions.AuthenticationInfoRead, Permissions.MappingRead],
      auth,
    );
    expect(await screen.findByText("secret password")).toBeTruthy();
    expect(screen.getByText("variable username")).toBeTruthy();
    expect(screen.queryByText("Required")).toBeNull();
    expect(screen.queryByRole("button", { name: "Save" })).toBeNull();
  });

  it.each([
    { canReadAuth: true, label: "Account" },
    { canReadAuth: false, label: auth.object.id },
  ])(
    "shows a read-only target's authentication with read permission $canReadAuth",
    async ({ canReadAuth, label }) => {
      renderModal(
        "target",
        [
          Permissions.TargetRead,
          ...(canReadAuth ? [Permissions.AuthenticationInfoRead] : []),
        ],
        target,
      );
      expect(await screen.findByText(label)).toBeTruthy();
      expect(screen.queryByRole("button", { name: "Save" })).toBeNull();
      if (!canReadAuth) expect(store.getCacaoResources).not.toHaveBeenCalled();
    },
  );

  it("maps one target address without losing other fields", async () => {
    const updated = {
      ...target,
      version: 2,
      object: {
        ...target.object,
        address: { ...target.object.address, url: [""] },
      },
    };
    vi.mocked(store.updateCacaoResource).mockResolvedValue(updated);
    vi.mocked(store.saveCacaoFieldMapping).mockResolvedValue({
      version: 1,
      modified: "2026-01-01",
      modified_by: "identity--1",
      fields: { "address.url": { secret: "webhook", status: "ok" } },
    });
    const close = renderModal(
      "target",
      [
        Permissions.TargetRead,
        Permissions.TargetWrite,
        Permissions.MappingRead,
        Permissions.MappingWrite,
        Permissions.SecretRead,
        Permissions.AuthenticationInfoRead,
      ],
      target,
    );
    fireEvent.keyDown(
      await screen.findByRole("combobox", { name: "Address source" }),
      { key: "ArrowDown" },
    );
    fireEvent.click(
      await screen.findByRole("option", { name: "Variable or secret" }),
    );
    fireEvent.keyDown(screen.getByRole("combobox", { name: "Address" }), {
      key: "ArrowDown",
    });
    fireEvent.click(
      await screen.findByRole("option", { name: "Secret: webhook" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(close).toHaveBeenCalled());
    expect(store.updateCacaoResource).toHaveBeenCalledWith(
      "target",
      target.object.id,
      1,
      updated.object,
    );
    expect(store.saveCacaoFieldMapping).toHaveBeenCalledWith(
      "target",
      target.object.id,
      0,
      { "address.url": { secret: "webhook" } },
    );
  });

  it("restores a literal port when switching back from a stored source", async () => {
    renderModal(
      "target",
      [
        Permissions.TargetRead,
        Permissions.TargetWrite,
        Permissions.MappingRead,
        Permissions.MappingWrite,
        Permissions.SecretRead,
      ],
      { ...target, object: { ...target.object, port: "443" } },
    );
    fireEvent.keyDown(
      await screen.findByRole("combobox", { name: "Port source" }),
      { key: "ArrowDown" },
    );
    fireEvent.click(
      await screen.findByRole("option", { name: "Variable or secret" }),
    );
    expect(screen.getByRole("combobox", { name: "Port" })).toBeTruthy();
    expect(screen.queryByRole("textbox", { name: "Port" })).toBeNull();
    fireEvent.keyDown(screen.getByRole("combobox", { name: "Port source" }), {
      key: "ArrowDown",
    });
    fireEvent.click(await screen.findByRole("option", { name: "Value" }));
    expect(screen.getByRole("textbox", { name: "Port" })).toHaveProperty(
      "value",
      "443",
    );
  });

  it("edits one address without dropping additional imported entries", async () => {
    const imported = {
      ...target,
      object: {
        ...target.object,
        address: {
          url: ["https://first.example", "https://extra.example"],
          ipv4: ["192.0.2.1"],
        },
      },
    };
    vi.mocked(store.updateCacaoResource).mockResolvedValue(imported);
    const close = renderModal(
      "target",
      [
        Permissions.TargetRead,
        Permissions.TargetWrite,
        Permissions.MappingRead,
      ],
      imported,
    );
    const input = await screen.findByRole("textbox", { name: "Address" });
    expect(input).toHaveProperty("value", "https://first.example");
    fireEvent.change(input, { target: { value: "https://updated.example" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(close).toHaveBeenCalled());
    expect(store.updateCacaoResource).toHaveBeenCalledWith(
      "target",
      imported.object.id,
      1,
      {
        ...imported.object,
        address: {
          url: ["https://updated.example", "https://extra.example"],
          ipv4: ["192.0.2.1"],
        },
      },
    );
  });

  it("requires the primary address even when imported extra entries exist", async () => {
    renderModal(
      "target",
      [
        Permissions.TargetRead,
        Permissions.TargetWrite,
        Permissions.MappingRead,
      ],
      {
        ...target,
        object: {
          ...target.object,
          address: { url: ["https://first.example", "https://extra.example"] },
        },
      },
    );
    fireEvent.change(await screen.findByRole("textbox", { name: "Address" }), {
      target: { value: "" },
    });
    expect(screen.getByRole("button", { name: "Save" })).toHaveProperty(
      "disabled",
      true,
    );
  });

  it("reports a shared source-loading failure once for all credentials", async () => {
    vi.mocked(store.getSecrets).mockRejectedValue(new Error("Unavailable"));
    renderModal("authentication-info", [
      Permissions.AuthenticationInfoRead,
      Permissions.AuthenticationInfoWrite,
      Permissions.MappingWrite,
      Permissions.SecretRead,
    ]);
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(screen.getAllByText("Could not load secrets.")).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
  });

  it("keeps a save failure in one persistent notice instead of repeating it in a toast", async () => {
    vi.mocked(store.updateCacaoResource).mockRejectedValue(
      new Error("Connection lost"),
    );
    renderModal(
      "target",
      [
        Permissions.TargetRead,
        Permissions.TargetWrite,
        Permissions.MappingRead,
      ],
      target,
    );
    fireEvent.change(await screen.findByRole("textbox", { name: "Name" }), {
      target: { value: "Renamed" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Connection lost");
    expect(screen.getAllByText(/Connection lost/)).toHaveLength(1);
    expect(toast.error).not.toHaveBeenCalled();
  });

  it("skips loading field mappings without MappingRead permission", async () => {
    renderModal("target", [Permissions.TargetRead], target);
    expect(await screen.findByText("Firewall")).toBeTruthy();
    expect(store.getCacaoFieldMapping).not.toHaveBeenCalled();
  });

  it("writes an empty address placeholder when creating a target with a mapped address", async () => {
    const created: CacaoResource<"target"> = {
      version: 1,
      modified: "2026-01-01",
      modified_by: "identity--1",
      object: {
        id: "http-api--new",
        type: "http-api",
        name: "API",
        address: { url: [""] },
      },
    };
    vi.mocked(store.createCacaoResource).mockResolvedValue(created);
    vi.mocked(store.saveCacaoFieldMapping).mockResolvedValue({
      version: 1,
      modified: "2026-01-01",
      modified_by: "identity--1",
      fields: { "address.url": { secret: "webhook", status: "ok" } },
    });
    const close = renderModal("target", [
      Permissions.TargetRead,
      Permissions.TargetWrite,
      Permissions.MappingRead,
      Permissions.MappingWrite,
      Permissions.SecretRead,
    ]);

    fireEvent.change(screen.getByRole("textbox", { name: /^Name/ }), {
      target: { value: "API" },
    });
    fireEvent.keyDown(
      screen.getByRole("combobox", { name: "Address source" }),
      { key: "ArrowDown" },
    );
    fireEvent.click(
      await screen.findByRole("option", { name: "Variable or secret" }),
    );
    fireEvent.keyDown(screen.getByRole("combobox", { name: "Address" }), {
      key: "ArrowDown",
    });
    fireEvent.click(
      await screen.findByRole("option", { name: "Secret: webhook" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Create" }));

    await waitFor(() => expect(close).toHaveBeenCalled());
    expect(store.createCacaoResource).toHaveBeenCalledWith(
      "target",
      expect.objectContaining({
        name: "API",
        type: "http-api",
        address: { url: [""] },
      }),
    );
  });

  it("disables saving when a literal port is invalid", async () => {
    renderModal(
      "target",
      [
        Permissions.TargetRead,
        Permissions.TargetWrite,
        Permissions.MappingRead,
      ],
      target,
    );
    const portInput = await screen.findByRole("textbox", { name: "Port" });
    fireEvent.change(portInput, { target: { value: "abc" } });
    expect(screen.getByRole("button", { name: "Save" })).toHaveProperty(
      "disabled",
      true,
    );
    fireEvent.change(portInput, { target: { value: "99999" } });
    expect(screen.getByRole("button", { name: "Save" })).toHaveProperty(
      "disabled",
      true,
    );
    fireEvent.change(portInput, { target: { value: "8443" } });
    expect(screen.getByRole("button", { name: "Save" })).toHaveProperty(
      "disabled",
      false,
    );
  });
});
