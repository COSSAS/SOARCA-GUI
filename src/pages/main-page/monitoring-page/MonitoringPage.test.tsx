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

import { getReporterState } from "@/api/reporter";
import { theme } from "@/theme";
import type { PlaybookExecutionReport } from "@/types";
import { MonitoringPage } from "./MonitoringPage";

const navigate = vi.fn();
vi.mock("react-router", () => ({ useNavigate: () => navigate }));
vi.mock("@/api/reporter", () => ({ getReporterState: vi.fn() }));

beforeAll(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});

afterAll(() => {
  vi.unstubAllGlobals();
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

const renderPage = () =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <ThemeProvider theme={theme}>
        <MonitoringPage />
      </ThemeProvider>
    </QueryClientProvider>,
  );

const report = (
  patch: Partial<PlaybookExecutionReport> = {},
): PlaybookExecutionReport => ({
  description: "",
  ended: "2026-01-01T00:00:05Z",
  execution_id: "exec-1",
  name: "Block IP",
  playbook_id: "playbook--1",
  request_interval: 5,
  started: "2026-01-01T00:00:00Z",
  status: "successfully_executed",
  status_text: "",
  step_results: {},
  type: "execution",
  ...patch,
});

describe("MonitoringPage", () => {
  it("hides header counters while loading and on initial fetch error", async () => {
    vi.mocked(getReporterState).mockReturnValueOnce(new Promise(() => {}));
    const { unmount } = renderPage();
    expect(screen.queryByText(/Executed/)).toBeNull();
    expect(screen.queryByText(/Running/)).toBeNull();
    unmount();

    vi.mocked(getReporterState)
      .mockRejectedValueOnce(new Error("Reporter unavailable"))
      .mockResolvedValueOnce([]);
    renderPage();
    expect(await screen.findByText(/Could not load executions/)).toBeTruthy();
    expect(screen.queryByText(/Executed/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(
      await screen.findByText("It looks like nothing is happening..."),
    ).toBeTruthy();
    expect(screen.getByText(/Executed/)).toBeTruthy();
  });

  it("handles invalid dates safely, flags manual actions, and URI-encodes execution ids", async () => {
    vi.mocked(getReporterState).mockResolvedValue([
      report({
        execution_id: "exec/with space",
        name: "Manual containment",
        started: "not-a-date",
        ended: "also-invalid",
        status: "ongoing",
        step_results: {
          "step--1": {
            automated_execution: false,
            commands_b64: [],
            description: "",
            ended: "",
            executed_by: "",
            execution_id: "exec/with space",
            name: "Approve",
            started: "",
            status: "ongoing",
            status_text: "",
            step_id: "step--1",
            variables: {},
          },
        },
      }),
    ]);

    renderPage();
    const rowName = await screen.findByText("Manual containment");
    expect(screen.getByText("—")).toBeTruthy();
    expect(screen.getByTitle("Manual action(s) needed")).toBeTruthy();

    fireEvent.click(rowName);
    await waitFor(() =>
      expect(navigate).toHaveBeenCalledWith("/monitoring/exec%2Fwith%20space"),
    );
  });
});
