// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "styled-components";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { theme } from "@/theme";
import type { Playbook } from "@/types";
import { createEmptyPlaybook } from "../model/edits";
import type { PanelTab } from "../model/specs";
import { cacao20 } from "../model/specs/cacao-2.0";
import { PlaybookPanel } from "./PlaybookPanel";
import { StepPanel } from "./StepPanel";
import { WorkspaceContext } from "../../workspace/workspaceContext";

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});

afterEach(cleanup);

const renderPanel = (
  playbook: Playbook,
  editing: boolean,
  panel: "step" | "playbook",
  activeTab?: PanelTab,
) =>
  render(
    <ThemeProvider theme={theme}>
      <WorkspaceContext
        value={{
          editing,
          isNew: false,
          bindings: {},
          mapping: {
            canRead: true,
            canEdit: true,
            loading: false,
            known: true,
            retry: vi.fn(),
          },
          change: vi.fn(),
          jsonDrafts: {},
          issues: [],
          setJsonDraft: vi.fn(),
        }}
      >
        {panel === "step" ? (
          <StepPanel
            playbook={playbook}
            spec={cacao20}
            stepId="action--1"
            activeTab={activeTab ?? "variables"}
            onSelectTab={vi.fn()}
          />
        ) : (
          <PlaybookPanel
            playbook={playbook}
            spec={cacao20}
            activeTab={activeTab ?? "overview"}
            onSelectTab={vi.fn()}
          />
        )}
      </WorkspaceContext>
    </ThemeProvider>,
  );

describe("step arguments", () => {
  it.each([false, true])(
    "separates declared and inferred references (editing: %s)",
    (editing) => {
      const playbook = createEmptyPlaybook("cacao-2.0");
      playbook.workflow["action--1"] = {
        type: "action",
        condition: "__declared__ and __used__ and __used__",
        in_args: ["__declared__"],
        out_args: ["__output__"],
      };
      renderPanel(playbook, editing, "step");

      const used = screen.getByRole("list", { name: "Used in this step" });
      expect(within(used).getAllByRole("listitem")).toHaveLength(1);
      expect(used.textContent).toContain("__used__");
      expect(used.textContent).not.toContain("__declared__");
      if (editing) {
        expect(screen.getByRole("combobox", { name: "Input" })).toBeTruthy();
      } else {
        expect(
          screen.getByRole("list", { name: "Input" }).textContent,
        ).toContain("__declared__");
        expect(
          screen.getByRole("list", { name: "Output" }).textContent,
        ).toContain("__output__");
      }
    },
  );
});

describe("playbook overview", () => {
  it.each(["step", "playbook"] as const)(
    "keeps %s JSON guidance in the Other fields info popover",
    (panel) => {
      const playbook = createEmptyPlaybook("cacao-2.0");
      playbook.workflow["action--1"] = { type: "action" };
      renderPanel(playbook, false, panel, "advanced");
      const info = screen.getByRole("button", { name: "About other fields" });
      const guidance = screen.getByText(/SOARCA keeps only CACAO 2.0 fields/);
      expect(guidance.closest("[popover]")?.id).toBe(
        info.getAttribute("popovertarget"),
      );
      expect(screen.getByLabelText("JSON")).toBeTruthy();
    },
  );

  it("shows the exception step in General", () => {
    const playbook = createEmptyPlaybook("cacao-2.0");
    playbook.workflow["end--exception"] = {
      type: "end",
      name: "Exception handler",
    };
    playbook.workflow_exception = "end--exception";
    renderPanel(playbook, false, "playbook");
    const general = screen.getByRole("region", { name: "General" });
    expect(within(general).getByLabelText("Exception step").textContent).toBe(
      "Exception handler",
    );
  });
});
