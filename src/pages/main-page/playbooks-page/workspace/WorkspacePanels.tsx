import { IconTrash } from "@tabler/icons-react";
import type { ReactNode } from "react";

import { IconButton, ThemeVariant } from "@/components";
import type { Playbook } from "@/types";

import { DetailBody, DiagramFrame } from "./Workspace.styles";
import { StepTitleText, StepTitleType } from "./SidePanel.styles";
import {
  UNKNOWN_STEP_COLOR,
  UNKNOWN_STEP_ICON,
} from "../visual-editor/canvas/constants";
import { StepIcon } from "../visual-editor/canvas/StepIcon";
import type { CacaoSpec } from "../visual-editor/model/specs";
import { CollapsibleSidePanel } from "./CollapsibleSidePanel";
import {
  Hint,
  ItemButton,
  SelectionList,
} from "../visual-editor/panels/Panel.styles";
import { PlaybookPanel } from "../visual-editor/panels/PlaybookPanel";
import { StepPanel } from "../visual-editor/panels/StepPanel";
import type { WorkspaceState } from "./useWorkspaceState";

type Props = {
  playbook: Playbook;
  spec: CacaoSpec;
  state: WorkspaceState;
  /** The selected ids that are still steps of the playbook. */
  selected: string[];
  /** The diagram, between the two panels. */
  children: ReactNode;
  /** Only in edit mode. */
  onRemoveStep?: (stepId: string) => void;
};

/** The selected step on the left, the diagram, and the playbook on the right. */
export const WorkspacePanels: React.FC<Props> = ({
  playbook,
  spec,
  state,
  selected,
  children,
  onRemoveStep,
}) => {
  const { rootRef } = state;
  const stepId = selected.length === 1 ? selected[0] : undefined;
  const step = stepId ? playbook.workflow[stepId] : undefined;
  const definition = step && spec.stepTypes[step.type];

  const stepPanel = {
    side: "left",
    label: "step details",
    collapsed: state.stepCollapsed,
    onToggle: state.toggleStep,
  } as const;

  return (
    <DetailBody
      ref={rootRef}
      $stepCollapsed={state.stepCollapsed}
      $detailsCollapsed={state.playbookCollapsed}
    >
      {stepId && step ? (
        <CollapsibleSidePanel
          {...stepPanel}
          tabbed
          title={
            <>
              <StepIcon
                icon={definition?.icon ?? UNKNOWN_STEP_ICON}
                $color={definition?.color ?? UNKNOWN_STEP_COLOR}
              />
              <StepTitleText>
                <span title={stepId}>{step.name || stepId}</span>
                <StepTitleType>{definition?.label ?? step.type}</StepTitleType>
              </StepTitleText>
            </>
          }
          actions={
            onRemoveStep && (
              <IconButton
                $icon={IconTrash}
                $label="Delete step"
                $variant={ThemeVariant.Error}
                onClick={() => onRemoveStep(stepId)}
              />
            )
          }
        >
          <StepPanel
            playbook={playbook}
            spec={spec}
            stepId={stepId}
            activeTab={state.stepTab}
            onSelectTab={state.selectStepTab}
          />
        </CollapsibleSidePanel>
      ) : (
        <CollapsibleSidePanel
          {...stepPanel}
          title={
            selected.length > 1 ? `${selected.length} steps selected` : "Step"
          }
        >
          {selected.length > 1 ? (
            <SelectionList>
              {selected.map((id) => (
                <ItemButton key={id} onClick={() => state.select([id])}>
                  {playbook.workflow[id]?.name || id}
                </ItemButton>
              ))}
            </SelectionList>
          ) : (
            <Hint>Select a step in the diagram to see its properties.</Hint>
          )}
        </CollapsibleSidePanel>
      )}
      <DiagramFrame>{children}</DiagramFrame>
      <CollapsibleSidePanel
        side="right"
        label="playbook details"
        title="Playbook"
        tabbed
        collapsed={state.playbookCollapsed}
        onToggle={state.togglePlaybook}
      >
        <PlaybookPanel
          playbook={playbook}
          spec={spec}
          activeTab={state.playbookTab}
          onSelectTab={state.selectPlaybookTab}
        />
      </CollapsibleSidePanel>
    </DetailBody>
  );
};
