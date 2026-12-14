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

import { getStepManualData, postStepActionResult } from "@/api/manual";
import { theme } from "@/theme";
import type {
  Execution,
  InteractionCommandData,
  StepExecutionReport,
} from "@/types";

import { ManualActionModal } from "./ManualActionModal";

vi.mock("@/api/manual", () => ({
  getStepManualData: vi.fn(),
  postStepActionResult: vi.fn(),
}));

const step = {
  step_id: "action--1",
  name: "Block the host",
  commands_b64: [
    btoa(String.fromCharCode(...new TextEncoder().encode("Blokkeer één host"))),
  ],
} as unknown as StepExecutionReport;

const interaction = (out_args: InteractionCommandData["out_args"]) =>
  ({ out_args }) as InteractionCommandData;

function renderModal() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const invalidate = vi.spyOn(client, "invalidateQueries");
  render(
    <QueryClientProvider client={client}>
      <ThemeProvider theme={theme}>
        <ManualActionModal
          activeStep={step}
          playbookId="playbook--1"
          executionId="execution-1"
          onClose={vi.fn()}
        />
      </ThemeProvider>
    </QueryClientProvider>,
  );
  return { invalidate };
}

const button = (name: string) =>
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

describe("ManualActionModal", () => {
  it("blocks an answer until the expected inputs have loaded", async () => {
    vi.mocked(getStepManualData)
      .mockRejectedValueOnce(new Error("Unavailable"))
      .mockResolvedValueOnce(interaction({}));
    renderModal();

    expect(
      await screen.findByText("Could not load the inputs this action needs."),
    ).toBeTruthy();
    expect(
      screen.queryByText(/does not require any variable inputs/),
    ).toBeNull();
    expect(button("Confirm").disabled).toBe(true);
    expect(button("Reject").disabled).toBe(true);
    fireEvent.click(button("Confirm"));
    expect(postStepActionResult).not.toHaveBeenCalled();

    fireEvent.click(button("Try again"));
    await waitFor(() => expect(button("Confirm").disabled).toBe(false));
  });

  it("submits an action without inputs and refreshes monitoring", async () => {
    vi.mocked(getStepManualData).mockResolvedValue(interaction({}));
    vi.mocked(postStepActionResult).mockResolvedValue({} as Execution);
    const { invalidate } = renderModal();

    await waitFor(() => expect(button("Confirm").disabled).toBe(false));
    fireEvent.click(button("Confirm"));

    await waitFor(() =>
      expect(postStepActionResult).toHaveBeenCalledWith(
        expect.objectContaining({
          response_status: "success",
          response_out_args: {},
        }),
      ),
    );
    await waitFor(() =>
      expect(invalidate).toHaveBeenCalledWith({ queryKey: ["monitoring"] }),
    );
  });

  it("does not submit a value that fails its type check", async () => {
    vi.mocked(getStepManualData).mockResolvedValue(
      interaction({ __count__: { type: "integer", name: "__count__" } }),
    );
    renderModal();

    const input = await screen.findByRole("textbox");
    fireEvent.change(input, { target: { value: "abc" } });

    expect(screen.getByText("Enter a whole number.")).toBeTruthy();
    expect(button("Confirm").disabled).toBe(true);

    fireEvent.change(input, { target: { value: "3" } });
    expect(button("Confirm").disabled).toBe(false);
  });

  it("rejects with the values SOARCA sent while the typed value is invalid", async () => {
    vi.mocked(getStepManualData).mockResolvedValue(
      interaction({
        __count__: { type: "integer", name: "__count__", value: "2" },
      }),
    );
    vi.mocked(postStepActionResult).mockResolvedValue({} as Execution);
    renderModal();

    fireEvent.change(await screen.findByRole("textbox"), {
      target: { value: "abc" },
    });
    expect(button("Confirm").disabled).toBe(true);
    expect(button("Reject").disabled).toBe(false);
    fireEvent.click(button("Reject"));

    await waitFor(() =>
      expect(postStepActionResult).toHaveBeenCalledWith(
        expect.objectContaining({
          response_status: "failure",
          response_out_args: {
            __count__: { type: "integer", name: "__count__", value: "2" },
          },
        }),
      ),
    );
  });

  it("shows UTF-8 instructions as written", async () => {
    vi.mocked(getStepManualData).mockResolvedValue(interaction({}));
    renderModal();

    expect(await screen.findByText("Blokkeer één host")).toBeTruthy();
  });
});
