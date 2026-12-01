import type { ReactNode } from "react";

import { Tabs, TabsProvider, ThemeSize } from "@/components";

import type { PanelTab } from "../model/specs";
import { getInvalidDrafts } from "./jsonDrafts";
import {
  IssueCount,
  PanelTabBar,
  PanelTabInner,
  PanelTabScroll,
} from "./Panel.styles";
import { usePanelForm } from "./panelForm";
import { useWorkspace } from "../../workspace/workspaceContext";

/** The content of the active tab. It scrolls below the tabs. */
export const PanelTabContent = ({ children }: { children: ReactNode }) => (
  <PanelTabScroll fillHeight>
    <PanelTabInner>{children}</PanelTabInner>
  </PanelTabScroll>
);

const TAB_LABELS: Record<PanelTab, string> = {
  overview: "Overview",
  variables: "Variables",
  resources: "Resources",
  advanced: "Advanced",
};

type PanelTabsProps = {
  tabs: readonly PanelTab[];
  onSelectTab: (tab: PanelTab) => void;
};

/** Tab bar of a properties panel. Each tab shows how many problems it has. */
export const PanelTabs: React.FC<PanelTabsProps> = ({ tabs, onSelectTab }) => {
  const { playbook, ownerId, tab: activeTab, issues } = usePanelForm();
  const { jsonDrafts } = useWorkspace();
  const invalidDrafts = getInvalidDrafts(jsonDrafts, playbook).filter(
    (draft) => draft.ownerId === ownerId,
  );

  const label = (tab: PanelTab) => {
    const tabIssues = issues.filter((issue) => issue.tab === tab);
    const tabDrafts = invalidDrafts.filter((draft) => draft.tab === tab);
    const count = tabIssues.length + tabDrafts.length;
    const blocking =
      tabDrafts.length > 0 || tabIssues.some((issue) => issue.blocking);
    return (
      <>
        {TAB_LABELS[tab]}
        {count > 0 && <IssueCount $blocking={blocking}>{count}</IssueCount>}
      </>
    );
  };

  const selectTab = (id: string) => {
    const tab = tabs.find((candidate) => candidate === id);
    if (tab) onSelectTab(tab);
  };

  return (
    <TabsProvider
      $initialTab={activeTab}
      $activeTab={activeTab}
      $onSelectTab={selectTab}
    >
      <PanelTabBar>
        <Tabs
          $size={ThemeSize.Small}
          $tabs={tabs.map((tab) => ({ id: tab, label: label(tab) }))}
        />
      </PanelTabBar>
    </TabsProvider>
  );
};
