// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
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

import { getStepManualData } from "@/api/manual";
import { getReportOfExecutionById } from "@/api/reporter";
import { AuthContext } from "@/auth/AuthContext";
import { theme } from "@/theme";
import type { PlaybookExecutionReport, StepExecutionReport } from "@/types";

import { ExecutionDetailPage } from "./ExecutionDetailPage";

vi.mock("@/api/reporter", () => ({ getReportOfExecutionById: vi.fn() }));
vi.mock("@/api/manual", () => ({
  getStepManualData: vi.fn(),
  postStepActionResult: vi.fn(),
}));

const manualStep = (
  status: StepExecutionReport["status"],
): StepExecutionReport => ({
  automated_execution: false,
  commands_b64: [],
  description: "",
  ended: "",
  executed_by: "",
  execution_id: "exec-1",
  name: "Approve",
  started: "2026-01-01T00:00:01Z",
  status,
  status_text: "",
  step_id: "action--1",
  variables: {},
});

const report = (
  patch: Partial<PlaybookExecutionReport> = {},
): PlaybookExecutionReport => ({
  description: "",
  ended: "",
  execution_id: "exec-1",
  name: "Block IP",
  playbook_id: "playbook--1",
  request_interval: 5,
  started: "2026-01-01T00:00:00Z",
  status: "ongoing",
  status_text: "",
  step_results: {},
  type: "execution",
  ...patch,
});

const renderPage = () =>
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
            isError: false,
            can: () => true,
            logout: vi.fn(),
            retry: vi.fn(),
          }}
        >
          <MemoryRouter initialEntries={["/monitoring/exec-1"]}>
            <Routes>
              <Route
                path="/monitoring/:executionId"
                element={<ExecutionDetailPage />}
              />
            </Routes>
          </MemoryRouter>
        </AuthContext>
      </ThemeProvider>
    </QueryClientProvider>,
  );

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

describe("ExecutionDetailPage", () => {
  it("says the report may be out of date when a refresh fails", async () => {
    vi.mocked(getReportOfExecutionById)
      .mockResolvedValueOnce(report())
      .mockRejectedValue(new Error("Unavailable"));
    renderPage();

    expect(await screen.findByText("exec-1")).toBeTruthy();
    expect(
      await screen.findByText(
        "Could not refresh this report. The details below may be out of date.",
        {},
        { timeout: 3000 },
      ),
    ).toBeTruthy();
    expect(screen.getByText("exec-1")).toBeTruthy();
  });

  it("closes the manual action once the step no longer waits for an answer", async () => {
    vi.mocked(getStepManualData).mockReturnValue(new Promise(() => {}));
    vi.mocked(getReportOfExecutionById)
      .mockResolvedValueOnce(
        report({ step_results: { "action--1": manualStep("ongoing") } }),
      )
      .mockResolvedValue(
        report({
          step_results: { "action--1": manualStep("successfully_executed") },
        }),
      );
    renderPage();

    fireEvent.click(await screen.findByText("User action required"));
    expect(screen.getByText("Manual action required")).toBeTruthy();

    await waitFor(
      () => expect(screen.queryByText("Manual action required")).toBeNull(),
      { timeout: 3000 },
    );
  });
});
