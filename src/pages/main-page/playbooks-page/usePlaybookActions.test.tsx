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
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { deletePlaybook } from "@/api/playbooks";
import { triggerPlaybookById } from "@/api/trigger";
import { theme } from "@/theme";
import type { Playbook } from "@/types";

import { usePlaybookActions } from "./usePlaybookActions";

vi.mock("@/api/trigger", () => ({ triggerPlaybookById: vi.fn() }));
vi.mock("@/api/playbooks", () => ({ deletePlaybook: vi.fn() }));
vi.mock("@/auth/permissions", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/auth/permissions")>()),
  STORED_RESOURCES_AVAILABLE: false,
}));

const playbook = {
  id: "playbook--1",
  name: "Block IP",
  target_definitions: { "http-api--1": { type: "http-api", name: "API" } },
} as unknown as Playbook;

const Actions = () => {
  const { openRun, openDelete, dialogs } = usePlaybookActions(playbook);
  return (
    <>
      <button onClick={openRun}>Open run</button>
      <button onClick={openDelete}>Open delete</button>
      {dialogs}
    </>
  );
};

const renderActions = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ThemeProvider theme={theme}>
        <MemoryRouter>
          <Actions />
        </MemoryRouter>
      </ThemeProvider>
    </QueryClientProvider>,
  );

const originalShowModal = HTMLDialogElement.prototype.showModal;
const originalClose = HTMLDialogElement.prototype.close;

beforeAll(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute("open");
  };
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

describe("usePlaybookActions", () => {
  it("asks for a plain confirmation for targets while stored resources are off", () => {
    renderActions();
    fireEvent.click(screen.getByText("Open run"));
    expect(screen.getByText("Run the playbook 'Block IP' now?")).toBeTruthy();
  });

  it("dismisses a backdrop click but not a drag from inside the dialog", () => {
    renderActions();
    fireEvent.click(screen.getByText("Open run"));
    const dialog = screen.getByRole("dialog");
    fireEvent.pointerDown(screen.getByText("Run the playbook 'Block IP' now?"));
    fireEvent.click(dialog);
    expect(screen.getByRole("dialog")).toBe(dialog);
    fireEvent.pointerDown(dialog);
    fireEvent.click(dialog);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("keeps the delete confirmation open until the request finishes", async () => {
    let finish = () => {};
    vi.mocked(deletePlaybook).mockReturnValue(
      new Promise<void>((resolve) => (finish = resolve)),
    );
    renderActions();
    fireEvent.click(screen.getByText("Open delete"));
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));

    await waitFor(() => expect(deletePlaybook).toHaveBeenCalled());
    const cancel = screen.getByRole<HTMLButtonElement>("button", {
      name: "Cancel",
    });
    expect(cancel.disabled).toBe(true);

    finish();
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull(),
    );
    expect(triggerPlaybookById).not.toHaveBeenCalled();
  });
});
