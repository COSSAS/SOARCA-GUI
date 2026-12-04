import { useRef, useState } from "react";

import { PLAYBOOK_OWNER } from "../visual-editor/model/rules";
import type { PanelTab } from "../visual-editor/model/specs";

const sameIds = (a: string[], b: string[]) =>
  a.length === b.length && a.every((id, index) => id === b[index]);

/** Selection, tabs and collapsed state of the step and playbook panels. */
export const useWorkspaceState = (initialSelection: string[]) => {
  const [selectedIds, setSelectedIds] = useState(initialSelection);
  const [stepTab, setStepTab] = useState<PanelTab>("overview");
  const [playbookTab, setPlaybookTab] = useState<PanelTab>("overview");
  const [stepCollapsed, setStepCollapsed] = useState(false);
  const [playbookCollapsed, setPlaybookCollapsed] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const select = (ids: string[]) => {
    if (sameIds(ids, selectedIds)) return;
    setSelectedIds(ids);
  };

  const openStep = (id: string) => {
    setSelectedIds([id]);
    setStepCollapsed(false);
  };

  /** Shows the tab with the issue and focuses its first invalid field. */
  const showIssue = (ownerId: string, tab?: PanelTab) => {
    if (ownerId === PLAYBOOK_OWNER) {
      if (tab) setPlaybookTab(tab);
      setPlaybookCollapsed(false);
    } else {
      setSelectedIds([ownerId]);
      if (tab) setStepTab(tab);
      setStepCollapsed(false);
    }
    // Wait for the panel to show the tab.
    requestAnimationFrame(() => {
      const side = ownerId === PLAYBOOK_OWNER ? "right" : "left";
      const target = rootRef.current?.querySelector<HTMLElement>(
        `[data-panel="${side}"] [data-invalid]`,
      );
      const control = target?.matches("button")
        ? target
        : target?.querySelector<HTMLElement>("input, textarea, select, button");
      control?.focus();
    });
  };

  return {
    rootRef,
    selectedIds,
    select,
    openStep,
    stepTab,
    selectStepTab: setStepTab,
    playbookTab,
    selectPlaybookTab: setPlaybookTab,
    stepCollapsed,
    toggleStep: () => setStepCollapsed((collapsed) => !collapsed),
    playbookCollapsed,
    togglePlaybook: () => setPlaybookCollapsed((collapsed) => !collapsed),
    showIssue,
  };
};

export type WorkspaceState = ReturnType<typeof useWorkspaceState>;
