// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import toast from "react-hot-toast";

import { createPlaybook, updatePlaybook } from "@/api/playbooks";
import { savePlaybookMapping } from "@/api/store";
import type { Playbook } from "@/types";

import { PlaybookVisualCreatePage } from "./PlaybookVisualCreatePage";

const navigate = vi.fn();
vi.mock("react-router", () => ({ useNavigate: () => navigate }));
vi.mock("react-hot-toast", () => ({
  default: { success: vi.fn(), error: vi.fn() },
}));
vi.mock("@/api/playbooks", () => ({
  createPlaybook: vi.fn(),
  updatePlaybook: vi.fn(),
  getPlaybooks: vi.fn(),
  getPlaybookById: vi.fn(),
}));
vi.mock("@/api/store", () => ({
  savePlaybookMapping: vi.fn(),
  deletePlaybookMapping: vi.fn(),
}));
vi.mock("./workspace/PlaybookWorkspace", () => ({
  PlaybookWorkspace: ({
    playbook,
    onSave,
    onDone,
  }: {
    playbook: Playbook;
    onSave: (playbook: Playbook, mapping: object) => Promise<unknown>;
    onDone: () => void;
  }) => (
    <button
      onClick={() =>
        onSave(playbook, {
          variables: { __token__: { secret: "jira-token" } },
          version: 0,
          changed: true,
        }).then(onDone, () => {})
      }
    >
      Save
    </button>
  ),
}));

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe("PlaybookVisualCreatePage", () => {
  it("retries a failed mapping without creating a second playbook", async () => {
    vi.mocked(createPlaybook).mockResolvedValue({
      id: "playbook--saved",
    } as Playbook);
    vi.mocked(updatePlaybook).mockResolvedValue({
      id: "playbook--saved",
    } as Playbook);
    vi.mocked(savePlaybookMapping)
      .mockRejectedValueOnce(new Error("Mapping unavailable"))
      .mockResolvedValueOnce(
        {} as Awaited<ReturnType<typeof savePlaybookMapping>>,
      );
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    render(
      <QueryClientProvider client={client}>
        <PlaybookVisualCreatePage />
      </QueryClientProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(vi.mocked(toast.error).mock.calls[0][0]).toContain(
      "playbook was saved, but its resource mappings were not",
    );
    expect(navigate).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(navigate).toHaveBeenCalled());
    expect(createPlaybook).toHaveBeenCalledTimes(1);
    expect(updatePlaybook).toHaveBeenCalledTimes(1);
    expect(savePlaybookMapping).toHaveBeenCalledTimes(2);
    expect(savePlaybookMapping).toHaveBeenLastCalledWith("playbook--saved", 0, {
      __token__: { secret: "jira-token" },
    });
  });
});
