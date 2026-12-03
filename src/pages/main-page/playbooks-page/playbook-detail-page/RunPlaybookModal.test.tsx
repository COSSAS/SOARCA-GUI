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
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { resolvePlaybook } from "@/api/store";
import { triggerPlaybookById } from "@/api/trigger";
import { AuthContext } from "@/auth/AuthContext";
import { Permissions, type Permission } from "@/auth/permissions";
import { theme } from "@/theme";
import type { Execution, Playbook, PlaybookResolve } from "@/types";

import { RunPlaybookModal } from "./RunPlaybookModal";

vi.mock("@/api/store", () => ({ resolvePlaybook: vi.fn() }));
vi.mock("@/api/trigger", () => ({ triggerPlaybookById: vi.fn() }));

const playbook = {
  id: "playbook--1",
  playbook_variables: {
    __token__: { type: "string", external: true },
    __host__: { type: "string", external: true, value: "a" },
  },
} as unknown as Playbook;

const resolved = (patch: Partial<PlaybookResolve>): PlaybookResolve => ({
  playbook_id: playbook.id,
  ready: true,
  variables: [
    { ref: "__token__", source: { secret: "jira" }, version: 1, status: "ok" },
  ],
  unmapped: [],
  ...patch,
});

function renderModal(permissions?: Permission[]) {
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
            isLoggingOut: false,
            isError: false,
            can: (permission) =>
              permissions ? permissions.includes(permission) : true,
            logout: vi.fn(),
            retry: vi.fn(),
          }}
        >
          <RunPlaybookModal
            playbook={playbook}
            isOpen
            onClose={vi.fn()}
            onSuccess={vi.fn()}
          />
        </AuthContext>
      </ThemeProvider>
    </QueryClientProvider>,
  );
}

const runButton = (name: string) =>
  screen.getByRole<HTMLButtonElement>("button", { name });

const originalShowModal = HTMLDialogElement.prototype.showModal;
const originalClose = HTMLDialogElement.prototype.close;

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute("open");
  };
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

afterAll(() => {
  HTMLDialogElement.prototype.showModal = originalShowModal;
  HTMLDialogElement.prototype.close = originalClose;
  vi.unstubAllGlobals();
});

describe("RunPlaybookModal", () => {
  it("does not show variable inputs or allow a run while checking", () => {
    vi.mocked(resolvePlaybook).mockReturnValue(new Promise(() => {}));
    renderModal();
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(runButton("Run with variables").disabled).toBe(true);
    expect(runButton("Run without variables").disabled).toBe(true);
  });

  it("allows retrying or running without variables when the check fails", async () => {
    vi.mocked(resolvePlaybook)
      .mockRejectedValueOnce(new Error("Unavailable"))
      .mockResolvedValueOnce(
        resolved({ ready: false, unmapped: ["__host__"] }),
      );
    renderModal();
    expect(
      await screen.findByText(
        /Could not check which variables come from the playbook mapping/,
      ),
    ).toBeTruthy();
    expect(runButton("Run with variables").disabled).toBe(true);
    expect(runButton("Run without variables").disabled).toBe(false);

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() =>
      expect(runButton("Run with variables").disabled).toBe(false),
    );
  });

  it("sends only the unmapped external variables when nothing else blocks the run", async () => {
    vi.mocked(resolvePlaybook).mockResolvedValue(
      resolved({ ready: false, unmapped: ["__host__"] }),
    );
    vi.mocked(triggerPlaybookById).mockResolvedValue({} as Execution);
    renderModal();
    await waitFor(() =>
      expect(runButton("Run with variables").disabled).toBe(false),
    );
    fireEvent.click(runButton("Run with variables"));
    await waitFor(() =>
      expect(triggerPlaybookById).toHaveBeenCalledWith(playbook.id, {
        __host__: { type: "string", value: "a" },
      }),
    );
  });

  it("offers a single Run playbook action when all external variables are mapped", async () => {
    vi.mocked(resolvePlaybook).mockResolvedValue(
      resolved({
        ready: true,
        variables: [
          {
            ref: "__token__",
            source: { secret: "jira" },
            version: 1,
            status: "ok",
          },
          {
            ref: "__host__",
            source: { variable: "fw-host" },
            version: 2,
            status: "ok",
          },
        ],
      }),
    );
    vi.mocked(triggerPlaybookById).mockResolvedValue({} as Execution);
    renderModal();

    const start = await screen.findByRole<HTMLButtonElement>("button", {
      name: "Run playbook",
    });
    expect(start.disabled).toBe(false);
    expect(
      screen.queryByRole("button", { name: "Run with variables" }),
    ).toBeNull();
    fireEvent.click(start);

    await waitFor(() =>
      expect(triggerPlaybookById).toHaveBeenCalledWith(playbook.id, undefined),
    );
  });

  it("skips mapping resolution and sends all external variables without MappingRead permission", async () => {
    vi.mocked(triggerPlaybookById).mockResolvedValue({} as Execution);
    renderModal([Permissions.PlaybookRead, Permissions.PlaybookExecute]);

    expect(resolvePlaybook).not.toHaveBeenCalled();
    fireEvent.click(runButton("Run with variables"));
    await waitFor(() =>
      expect(triggerPlaybookById).toHaveBeenCalledWith(playbook.id, {
        __token__: { type: "string", value: "" },
        __host__: { type: "string", value: "a" },
      }),
    );
  });

  it("blocks the run when a mapped variable cannot be read", async () => {
    vi.mocked(resolvePlaybook).mockResolvedValue(
      resolved({
        ready: false,
        variables: [
          { ref: "__token__", source: { secret: "jira" }, status: "missing" },
        ],
      }),
    );
    renderModal();
    expect(
      await screen.findByText(/Some mapped variables cannot be read/),
    ).toBeTruthy();
    expect(runButton("Run with variables").disabled).toBe(true);
    expect(runButton("Run without variables").disabled).toBe(true);
  });
});
