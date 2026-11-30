import { useId } from "react";

import {
  FormGroup,
  FormLabel,
  RequiredMark,
  SearchSelect,
  ThemeSize,
} from "@/components";
import type { Playbook } from "@/types";
import { formatDateTime } from "@/utils";

import { getOwnedPlaybookKeys } from "../model/fields";
import { PLAYBOOK_OWNER } from "../model/rules";
import {
  PLAYBOOK_TABS,
  SUPPORTED_SPEC_VERSIONS,
  type CacaoSpec,
  type PanelTab,
} from "../model/specs";
import { IssueNotices } from "./IssueNotices";
import { PanelBody, PanelHeader } from "./Panel.styles";
import { PanelFormContext } from "./panelForm";
import {
  InfoRow,
  OtherFields,
  Section,
  TabFields,
  type Update,
} from "./panelSections";
import { PanelTabContent, PanelTabs } from "./PanelTabs";
import { ExternalVariables } from "./ExternalVariables";
import { useWorkspace } from "./workspaceContext";

type PlaybookPanelProps = {
  playbook: Playbook;
  spec: CacaoSpec;
  activeTab: PanelTab | undefined;
  onSelectTab: (tab: PanelTab) => void;
};

const SpecVersionSelect: React.FC<{
  version: string;
  onChange: (version: string) => void;
}> = ({ version, onChange }) => {
  const id = useId();
  return (
    <FormGroup>
      <FormLabel htmlFor={id}>
        CACAO version
        <RequiredMark />
      </FormLabel>
      <SearchSelect
        inputId={id}
        $required
        $size={ThemeSize.Small}
        $searchable={false}
        $clearable={false}
        $value={version}
        $onChange={(next) => next && onChange(next)}
        $options={SUPPORTED_SPEC_VERSIONS.map((value) => ({
          value,
          label: value,
        }))}
      />
    </FormGroup>
  );
};

const formatDate = (value?: string) =>
  value ? formatDateTime(value) : "Not set";

const Metadata: React.FC<{
  playbook: Playbook;
  /** Only for a new playbook in edit mode: an existing one keeps its CACAO version. */
  onChangeSpec?: (version: string) => void;
}> = ({ playbook, onChangeSpec }) => (
  <Section title="Metadata">
    <InfoRow label="ID" value={playbook.id} copyable />
    <InfoRow label="Created by" value={playbook.created_by || "Not set"} />
    <InfoRow label="Created" value={formatDate(playbook.created)} />
    <InfoRow label="Modified" value={formatDate(playbook.modified)} />
    {onChangeSpec ? (
      <SpecVersionSelect
        version={playbook.spec_version}
        onChange={onChangeSpec}
      />
    ) : (
      <InfoRow label="CACAO version" value={playbook.spec_version} />
    )}
  </Section>
);

export const PlaybookPanel: React.FC<PlaybookPanelProps> = ({
  playbook,
  spec,
  activeTab,
  onSelectTab,
}) => {
  const workspace = useWorkspace();
  const issues = workspace.issues.filter(
    (issue) => issue.ownerId === PLAYBOOK_OWNER,
  );
  const tab =
    PLAYBOOK_TABS.find((candidate) => candidate === activeTab) ?? "overview";
  const variableFields =
    spec.playbookFields.find((field) => field.key === "playbook_variables")
      ?.entry ?? [];
  const update: Update<Playbook> = (change) =>
    workspace.change({ playbook: change });

  return (
    <PanelFormContext
      value={{
        playbook,
        ownerId: PLAYBOOK_OWNER,
        tab,
        issues,
        readOnly: !workspace.editing,
      }}
    >
      <PanelBody>
        <PanelHeader>
          <IssueNotices issues={issues.filter((issue) => !issue.field)} />
          <PanelTabs tabs={PLAYBOOK_TABS} onSelectTab={onSelectTab} />
        </PanelHeader>
        <PanelTabContent>
          <TabFields
            tab={tab}
            fields={spec.playbookFields.filter((field) => field.tab === tab)}
            value={playbook}
            onChange={update}
          />
          {tab === "overview" && (
            <Metadata
              playbook={playbook}
              onChangeSpec={
                workspace.editing && workspace.isNew
                  ? (version) =>
                      update((current) => ({
                        ...current,
                        spec_version: version,
                      }))
                  : undefined
              }
            />
          )}
          {tab === "variables" && (
            <ExternalVariables playbook={playbook} fields={variableFields} />
          )}
          {tab === "advanced" && (
            <OtherFields
              value={playbook}
              owned={getOwnedPlaybookKeys(spec)}
              hint="Playbook fields without an input. SOARCA keeps only CACAO 2.0 fields and drops the rest when you save."
              onChange={update}
            />
          )}
        </PanelTabContent>
      </PanelBody>
    </PanelFormContext>
  );
};
