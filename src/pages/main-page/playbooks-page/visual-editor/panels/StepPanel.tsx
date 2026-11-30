import { IconInfoCircle } from "@tabler/icons-react";
import { useId, useState } from "react";

import {
  FormGroup,
  FormLabel,
  Icon,
  Input,
  Popover,
  ThemeSize,
} from "@/components";
import type { Playbook, Step } from "@/types";

import { updateStep } from "../model/edits";
import {
  getExtraStepFields,
  getOwnedStepKeys,
  getStepFields,
  setExtraStepFields,
} from "../model/fields";
import { STEP_TABS, type CacaoSpec, type PanelTab } from "../model/specs";
import { getVariableUse } from "../model/variableUse";
import { IssueNotices } from "./IssueNotices";
import {
  HelpSection,
  Hint,
  PanelBody,
  PanelHeader,
  SpecBadgeRow,
} from "./Panel.styles";
import { PanelFormContext } from "./panelForm";
import {
  InfoRow,
  OtherFields,
  Section,
  TabFields,
  type Update,
} from "./panelSections";
import { PanelTabContent, PanelTabs } from "./PanelTabs";
import { ValueList } from "./FieldValue";
import { useWorkspace } from "./workspaceContext";

type StepPanelProps = {
  playbook: Playbook;
  spec: CacaoSpec;
  stepId: string;
  activeTab: PanelTab | undefined;
  onSelectTab: (tab: PanelTab) => void;
};

type CaseNameInputProps = {
  name: string;
  isTaken: (name: string) => boolean;
  onRename: (name: string) => void;
};

/** Renames on blur. An empty or taken name goes back to the old one. */
const CaseNameInput: React.FC<CaseNameInputProps> = ({
  name,
  isTaken,
  onRename,
}) => {
  const [text, setText] = useState(name);
  const commit = () => {
    const next = text.trim();
    if (next && next !== name && !isTaken(next)) onRename(next);
    else setText(name);
  };
  return (
    <Input
      $size={ThemeSize.Small}
      aria-label={`Case ${name}`}
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={commit}
    />
  );
};

const renameCaseKey = (step: Step, oldKey: string, newKey: string): Step => ({
  ...step,
  // Rebuilt to keep the case order.
  cases: Object.fromEntries(
    Object.entries(step.cases ?? {}).map(([key, target]) => [
      key === oldKey ? newKey : key,
      target,
    ]),
  ),
});

const Cases: React.FC<{
  step: Step;
  editing: boolean;
  onChange: Update<Step>;
}> = ({ step, editing, onChange }) => (
  <FormGroup>
    <FormLabel as="span">Cases</FormLabel>
    {Object.keys(step.cases ?? {}).map((key) =>
      editing ? (
        <CaseNameInput
          key={key}
          name={key}
          isTaken={(name) => name in (step.cases ?? {})}
          onRename={(name) =>
            onChange((current) => renameCaseKey(current, key, name))
          }
        />
      ) : (
        <Hint key={key}>{key}</Hint>
      ),
    )}
  </FormGroup>
);

/** Variables the step content uses without listing them in Input. */
const UsedVariables: React.FC<{ names: string[] }> = ({ names }) => {
  const labelId = useId();
  const infoId = useId();
  return (
    <FormGroup>
      <SpecBadgeRow>
        <FormLabel as="span" id={labelId}>
          Used in this step
        </FormLabel>
        <Popover
          id={infoId}
          $label="About variables used in this step"
          $compact
          $trigger={<Icon $icon={IconInfoCircle} $size={ThemeSize.Small} />}
        >
          <HelpSection>
            <Hint>
              Detected from names such as __example__ in the step's content,
              excluding Input, Output, and step variables. Edit the step's
              content to change these references.
            </Hint>
          </HelpSection>
        </Popover>
      </SpecBadgeRow>
      <ValueList values={names} labelId={labelId} />
    </FormGroup>
  );
};

export const StepPanel: React.FC<StepPanelProps> = ({
  playbook,
  spec,
  stepId,
  activeTab,
  onSelectTab,
}) => {
  const workspace = useWorkspace();
  const step = playbook.workflow[stepId];
  if (!step) return null;
  const issues = workspace.issues.filter((issue) => issue.ownerId === stepId);
  const definition = spec.stepTypes[step.type];
  const stepFields = getStepFields(spec, definition);
  // Only actions use agents and targets, so other steps skip the tab.
  const tabs = STEP_TABS.filter(
    (candidate) =>
      candidate !== "resources" ||
      stepFields.some((field) => field.tab === "resources"),
  );
  const tab = tabs.find((candidate) => candidate === activeTab) ?? "overview";
  const undeclared = getVariableUse(step).inputs.filter(
    (name) => !step.in_args?.includes(name),
  );
  const update: Update<Step> = (change) =>
    workspace.change({
      playbook: (current) => {
        const saved = current.workflow[stepId];
        return saved ? updateStep(current, stepId, change(saved)) : current;
      },
    });

  return (
    <PanelFormContext
      value={{
        playbook,
        step,
        ownerId: stepId,
        tab,
        issues,
        readOnly: !workspace.editing,
      }}
    >
      <PanelBody>
        <PanelHeader>
          <IssueNotices issues={issues.filter((issue) => !issue.field)} />
          <PanelTabs tabs={tabs} onSelectTab={onSelectTab} />
        </PanelHeader>
        <PanelTabContent>
          <TabFields
            tab={tab}
            fields={stepFields.filter((field) => field.tab === tab)}
            value={step}
            onChange={update}
            general={
              tab === "overview" &&
              step.cases && (
                <Cases
                  step={step}
                  editing={workspace.editing}
                  onChange={update}
                />
              )
            }
            extras={{
              Arguments: undeclared.length > 0 && (
                <UsedVariables names={undeclared} />
              ),
            }}
          />
          {tab === "overview" && (
            <Section title="Metadata">
              <InfoRow label="Type" value={step.type} />
              <InfoRow label="ID" value={stepId} copyable />
            </Section>
          )}
          {tab === "advanced" && (
            <OtherFields
              value={step}
              owned={getOwnedStepKeys(spec, definition)}
              hint="Step fields without an input. SOARCA keeps only CACAO 2.0 fields and drops the rest when you save."
              getExtra={getExtraStepFields}
              setExtra={setExtraStepFields}
              onChange={update}
            />
          )}
        </PanelTabContent>
      </PanelBody>
    </PanelFormContext>
  );
};
