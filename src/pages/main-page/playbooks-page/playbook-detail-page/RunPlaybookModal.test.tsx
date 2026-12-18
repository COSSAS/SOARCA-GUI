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
import { storeQueries } from "@/api/storeQueries";
import { triggerPlaybookById } from "@/api/trigger";
import { ApiError } from "@/api/utils";
import { AuthContext } from "@/auth/AuthContext";
import { theme } from "@/theme";
import type { Execution, Playbook, PlaybookResolve } from "@/types";

import { RunPlaybookModal } from "./RunPlaybookModal";

vi.mock("@/api/store", () => ({ resolvePlaybook: vi.fn() }));
vi.mock("@/api/trigger", () => ({ triggerPlaybookById: vi.fn() }));
const features = vi.hoisted(() => ({ storedResources: true }));
vi.mock("@/auth/permissions", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/auth/permissions")>()),
  get STORED_RESOURCES_AVAILABLE() {
    return features.storedResources;
  },
}));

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

function renderModal(
  canReadMapping = true,
  currentPlaybook = playbook,
  cachedResolve?: PlaybookResolve,
) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  if (cachedResolve)
    client.setQueryData(
      storeQueries.resolve(currentPlaybook.id).queryKey,
      cachedResolve,
    );
  return render(
    <QueryClientProvider client={client}>
      <ThemeProvider theme={theme}>
        <AuthContext
          value={{
            user: null,
            noAccess: false,
            isLoading: false,
            isError: false,
            can: () => canReadMapping,
            logout: vi.fn(),
            retry: vi.fn(),
          }}
        >
          <RunPlaybookModal
            playbook={currentPlaybook}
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
  features.storedResources = true;
});

afterAll(() => {
  HTMLDialogElement.prototype.showModal = originalShowModal;
  HTMLDialogElement.prototype.close = originalClose;
  vi.unstubAllGlobals();
});

describe("RunPlaybookModal", () => {
  it.each([true, false])(
    "preserves manual external variables with resource integration disabled and mapping permission %s",
    async (canReadMapping) => {
      features.storedResources = false;
      vi.mocked(triggerPlaybookById).mockResolvedValue({} as Execution);
      renderModal(canReadMapping, playbook, resolved({ ready: false }));
      const inputs = screen.getAllByRole("textbox");
      fireEvent.change(inputs[0], { target: { value: "manual-token" } });
      fireEvent.change(inputs[1], { target: { value: "example.org" } });
      expect(runButton("Run with variables").disabled).toBe(false);
      fireEvent.click(runButton("Run with variables"));
      await waitFor(() =>
        expect(triggerPlaybookById).toHaveBeenCalledWith(playbook.id, {
          __token__: { type: "string", value: "manual-token" },
          __host__: { type: "string", value: "example.org" },
        }),
      );
      expect(resolvePlaybook).not.toHaveBeenCalled();
    },
  );

  it("blocks a run with an invalid value and leaves out blank numbers", async () => {
    features.storedResources = false;
    vi.mocked(triggerPlaybookById).mockResolvedValue({} as Execution);
    renderModal(false, {
      id: "playbook--numbers",
      playbook_variables: {
        __count__: { type: "integer", external: true, value: "5" },
        __note__: { type: "string", external: true },
      },
    } as unknown as Playbook);
    const [count] = screen.getAllByRole("textbox");

    fireEvent.change(count, { target: { value: "abc" } });
    expect(screen.getByText("Enter a whole number.")).toBeTruthy();
    expect(runButton("Run with variables").disabled).toBe(true);

    fireEvent.change(count, { target: { value: "" } });
    fireEvent.click(runButton("Run with variables"));
    await waitFor(() =>
      expect(triggerPlaybookById).toHaveBeenCalledWith("playbook--numbers", {
        __note__: { type: "string", value: "" },
      }),
    );
  });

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
        /Could not check the playbook's stored resources/,
      ),
    ).toBeTruthy();
    expect(runButton("Run with variables").disabled).toBe(true);
    expect(runButton("Run without variables").disabled).toBe(false);

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() =>
      expect(runButton("Run with variables").disabled).toBe(false),
    );
  });

  it("does not submit manual values when mapping status is hidden", async () => {
    vi.mocked(triggerPlaybookById).mockResolvedValue({} as Execution);
    renderModal(false);

    expect(screen.getByText(/can only run without variables/)).toBeTruthy();
    expect(screen.queryAllByRole("textbox")).toHaveLength(0);
    expect(runButton("Run with variables").disabled).toBe(true);
    expect(runButton("Run without variables").disabled).toBe(false);

    fireEvent.click(runButton("Run without variables"));
    await waitFor(() =>
      expect(triggerPlaybookById).toHaveBeenCalledWith(playbook.id, undefined),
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
    expect(await screen.findByText("__token__: Missing")).toBeTruthy();
    expect(runButton("Run with variables").disabled).toBe(true);
    expect(runButton("Run without variables").disabled).toBe(true);
  });

  it("shows a structured 422 rejection from the trigger", async () => {
    vi.mocked(resolvePlaybook).mockResolvedValue(
      resolved({ ready: false, unmapped: ["__host__"] }),
    );
    vi.mocked(triggerPlaybookById).mockRejectedValue(
      new ApiError(
        422,
        { status: 422, message: "Not ready", "original-call": "/trigger" },
        {
          playbook_id: playbook.id,
          ready: false,
          variables: [{ ref: "__token__", status: "deleted" }],
          authentication_info: [
            {
              ref: "auth--1",
              status: "incomplete",
              fields: [{ field: "password", status: "missing" }],
            },
          ],
          targets: [{ ref: "target--1", status: "type_mismatch", fields: [] }],
          unmapped: ["__host__"],
        },
      ),
    );
    renderModal();
    await waitFor(() =>
      expect(runButton("Run with variables").disabled).toBe(false),
    );
    fireEvent.click(runButton("Run with variables"));
    expect(await screen.findByText("__token__: Deleted")).toBeTruthy();
    expect(screen.getByText("Nothing fills: __host__")).toBeTruthy();
    expect(screen.getByText("auth--1: incomplete")).toBeTruthy();
    expect(screen.getByText("auth--1 password: Missing")).toBeTruthy();
    expect(screen.getByText("target--1: Type mismatch")).toBeTruthy();
  });

  it("blocks runs when resolve reports ready: false even without item details", async () => {
    const noVarsPlaybook = {
      id: "playbook--target",
      target_definitions: { "http-api--1": { type: "http-api", name: "API" } },
    } as unknown as Playbook;
    vi.mocked(resolvePlaybook).mockResolvedValue({
      playbook_id: noVarsPlaybook.id,
      ready: false,
      unmapped: [],
      variables: [],
    });
    renderModal(true, noVarsPlaybook);
    expect(
      await screen.findByText(/This playbook isn't ready to run/),
    ).toBeTruthy();
    expect(runButton("Run playbook").disabled).toBe(true);
  });

  it("keeps a single Run playbook button when a playbook without external variables fails /resolve", async () => {
    const targetPlaybook = {
      id: "playbook--target-fail",
      target_definitions: { "http-api--1": { type: "http-api", name: "API" } },
    } as unknown as Playbook;
    vi.mocked(resolvePlaybook).mockRejectedValue(new Error("Unavailable"));
    renderModal(true, targetPlaybook);
    expect(
      await screen.findByText(
        /Could not check the playbook's stored resources/,
      ),
    ).toBeTruthy();
    expect(runButton("Run playbook").disabled).toBe(false);
    expect(
      screen.queryByRole("button", { name: "Run with variables" }),
    ).toBeNull();
  });
});
