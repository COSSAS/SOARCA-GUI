// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { createMemoryRouter, Outlet, RouterProvider } from "react-router";
import { ThemeProvider } from "styled-components";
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

import { routes } from "@/App";
import { AuthContext } from "@/auth/AuthContext";
import { Permissions, type Permission } from "@/auth/permissions";
import { theme } from "@/theme";

import { RESOURCE_TABS } from "../resourceTabs";

vi.mock("@/auth/AuthProvider", () => ({
  AuthProvider: ({ children }: React.PropsWithChildren) => children,
}));

vi.mock("@/pages/main-page/MainPage", () => ({
  MainPage: () => <Outlet />,
  ScrollPage: () => <Outlet />,
}));

const fetch = vi.fn();

async function renderStore(
  path: string,
  permissions: Permission[] = [Permissions.PlaybookRead],
  anonymous = false,
) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <ThemeProvider theme={theme}>
        <AuthContext
          value={{
            user: {
              subject: "demo-user",
              provider: anonymous ? "anonymous" : "test",
              permissions,
              anonymous,
            },
            noAccess: false,
            isLoading: false,
            isError: false,
            can: (permission) => permissions.includes(permission),
            logout: vi.fn(),
            retry: vi.fn(),
          }}
        >
          <RouterProvider router={router} />
        </AuthContext>
      </ThemeProvider>
    </QueryClientProvider>,
  );
  await screen.findByText(/Preview only|Access denied/, {}, { timeout: 5000 });
}

const originalShowModal = HTMLDialogElement.prototype.showModal;
const originalClose = HTMLDialogElement.prototype.close;

beforeAll(async () => {
  // Keep the first test independent of Vitest's cold transform of the lazy pages.
  await Promise.all([
    import("./StorePage"),
    import("./VariablesPage"),
    import("./SecretsPage"),
    import("./CacaoResourcesPage"),
  ]);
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

beforeEach(() => vi.stubGlobal("fetch", fetch));
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

describe("read-only sample Resources", () => {
  it.each([
    ["/variables", "Variables"],
    ["/secrets", "Secrets"],
    ["/authentication-info", "Authentication"],
    ["/targets", "Targets"],
  ])(
    "shows %s to playbook readers without resource permissions or API requests",
    async (path, table) => {
      await renderStore(path);
      expect(screen.getByRole("table", { name: table })).toBeTruthy();
      expect(screen.getAllByRole("link")).toHaveLength(4);
      expect(screen.getByRole("alert").textContent).toContain(
        "read-only sample resources",
      );
      expect(screen.getByRole("alert").textContent).toContain(
        "cannot be used in playbooks",
      );
      expect(
        screen
          .getByRole("alert")
          .compareDocumentPosition(screen.getByRole("navigation")) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      expect(fetch).not.toHaveBeenCalled();
    },
  );

  it.each(RESOURCE_TABS)(
    "allows anonymous mode to open $label without resource permissions",
    async ({ path, label }) => {
      await renderStore(path, [], true);
      expect(screen.getByRole("table", { name: label })).toBeTruthy();
      expect(fetch).not.toHaveBeenCalled();
    },
  );

  it("denies signed-in users who cannot read playbooks", async () => {
    await renderStore("/variables", [Permissions.VariableRead]);
    expect(screen.getByText("Access denied")).toBeTruthy();
    expect(screen.queryByRole("table")).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });

  it.each(RESOURCE_TABS)(
    "never exposes write actions on $label even with all backend permissions",
    async ({ path }) => {
      await renderStore(path, Object.values(Permissions));
      expect(
        screen.queryByRole("button", { name: /^(New|Edit|Delete|Restore)/ }),
      ).toBeNull();
      expect(fetch).not.toHaveBeenCalled();
    },
  );

  it("keeps variable search, sorting, reveal and read-only history usable", async () => {
    await renderStore("/variables");
    const table = screen.getByRole("table", { name: "Variables" });
    expect(within(table).getAllByRole("row")[1].textContent).toContain(
      "api-timeout",
    );
    fireEvent.click(within(table).getByRole("button", { name: "Name" }));
    expect(within(table).getAllByRole("row")[1].textContent).toContain(
      "web-proxy-url",
    );
    fireEvent.change(
      screen.getByRole("searchbox", { name: "Search variables" }),
      { target: { value: "fw-api-user" } },
    );
    expect(screen.getByText("1 result")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "Reveal values of fw-api-user" }),
    );
    expect(screen.getByText("soarca-demo")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "View history of fw-api-user" }),
    );
    const history = screen.getByRole("list", {
      name: "Versions of fw-api-user",
    });
    expect(within(history).getByText("soarca")).toBeTruthy();
    expect(
      within(history).queryByRole("button", { name: /Restore/ }),
    ).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("shows secret history without exposing secret values or contacting a backend", async () => {
    await renderStore("/secrets");
    fireEvent.click(
      screen.getByRole("button", { name: "View history of fw-api-password" }),
    );
    expect(
      screen.getByRole("list", { name: "Versions of fw-api-password" }),
    ).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: /Reveal|Copy value/ }),
    ).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("shows a target's sample authentication name without resource permissions or requests", async () => {
    await renderStore("/targets");
    fireEvent.click(
      screen.getByRole("button", { name: "Show perimeter-firewall" }),
    );
    const dialog = screen.getByRole("dialog", { name: "View target" });
    expect(within(dialog).getByText("firewall-api")).toBeTruthy();
    expect(fetch).not.toHaveBeenCalled();
  });

  it.each([
    ["/targets", "perimeter-firewall", "View target"],
    ["/authentication-info", "firewall-api", "View authentication"],
  ])(
    "opens sample details on %s without loading mappings or allowing edits",
    async (path, name, title) => {
      await renderStore(path, Object.values(Permissions));
      fireEvent.click(screen.getByRole("button", { name: `Show ${name}` }));
      const dialog = screen.getByRole("dialog", { name: title });
      expect(within(dialog).getByText(name)).toBeTruthy();
      if (path === "/targets")
        expect(within(dialog).getByText("firewall-api")).toBeTruthy();
      expect(within(dialog).queryByRole("textbox")).toBeNull();
      expect(
        within(dialog).queryByRole("button", { name: /Save|Create/ }),
      ).toBeNull();
      fireEvent.click(within(dialog).getByRole("button", { name: "Close" }));
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(fetch).not.toHaveBeenCalled();
    },
  );
});
