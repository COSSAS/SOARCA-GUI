import { IconDeviceFloppy, IconPencil, IconX } from "@tabler/icons-react";
import { ReactFlowProvider, useReactFlow } from "@xyflow/react";
import { useMemo, useState } from "react";
import toast from "react-hot-toast";

import {
  Badge,
  Button,
  ConfirmDialog,
  Icon,
  Spacer,
  ThemeVariant,
} from "@/components";
import type { Playbook } from "@/types";

import {
  DetailHeader,
  DetailPage,
  PageTitle,
  TitleRow,
  PaletteOverlay,
} from "./Workspace.styles";
import { validatePlaybookJson } from "../utils";
import { ANIMATED_FIT_VIEW_OPTIONS } from "../visual-editor/canvas/constants";
import { FlowCanvas } from "../visual-editor/canvas/FlowCanvas";
import { removeSteps } from "../visual-editor/model/edits";
import { findSaveBlocker, getAllIssues } from "../visual-editor/model/rules";
import type { MappingDraft } from "../visual-editor/model/savePlaybook";
import { getSpec, type CacaoSpec } from "../visual-editor/model/specs";
import { getInvalidDrafts } from "../visual-editor/panels/jsonDrafts";
import { StepPalette } from "../visual-editor/panels/StepPalette";
import {
  WorkspaceContext,
  type Workspace,
} from "../visual-editor/panels/workspaceContext";
import { UnsupportedSpec } from "./UnsupportedSpec";
import { useDiagramEditor } from "./useDiagramEditor";
import { usePlaybookDraft } from "./usePlaybookDraft";
import { useWorkspaceState } from "./useWorkspaceState";
import { WorkspacePanels } from "./WorkspacePanels";
type Props = {
  /** The saved playbook, or the empty one of a new playbook. */
  playbook: Playbook;
  /** Defaults to the playbook name. */
  title?: string;
  /** Shown before the title, for example a back link. */
  leading?: React.ReactNode;
  /** Header buttons in view mode. Places the Edit button, which is null without edit rights. */
  actions?: (editButton: React.ReactNode) => React.ReactNode;
  /** Shows the Edit button. */
  canEdit?: boolean;
  initialEditing?: boolean;
  /** The playbook has not been created yet. */
  isNew?: boolean;
  /** Rejects when the save fails. The caller shows the error. */
  onSave: (playbook: Playbook, mapping: MappingDraft) => Promise<unknown>;
  /** Called after a save or a cancel has ended edit mode. */
  onDone?: () => void;
};

const WorkspaceContent: React.FC<Props & { baseSpec: CacaoSpec }> = ({
  playbook: base,
  baseSpec,
  title,
  leading,
  actions,
  canEdit = false,
  initialEditing = false,
  isNew = false,
  onSave,
  onDone,
}) => {
  const draft = usePlaybookDraft(base, baseSpec, { initialEditing, isNew });
  const { editing, playbook, bindings, dirty, edit } = draft;
  const [saving, setSaving] = useState(false);
  const [removingIds, setRemovingIds] = useState<string[]>();
  const { fitView } = useReactFlow();
  const state = useWorkspaceState(
    base.workflow_start ? [base.workflow_start] : [],
  );

  // A new playbook can only switch to a supported version.
  const spec = getSpec(playbook.spec_version) ?? baseSpec;
  // Stable between edits, so the canvas does not rebuild its nodes on unrelated renders.
  const selected = useMemo(
    () => state.selectedIds.filter((id) => playbook.workflow[id]),
    [state.selectedIds, playbook.workflow],
  );

  const issues = getAllIssues(playbook, spec, new Set(Object.keys(bindings)));
  const invalidDrafts = getInvalidDrafts(draft.jsonDrafts, playbook);
  const errors =
    issues.filter((issue) => issue.blocking).length + invalidDrafts.length;
  const warnings = issues.filter((issue) => !issue.blocking).length;

  const leaveEditing = () => {
    draft.stop();
    onDone?.();
  };

  const diagramEditor = useDiagramEditor(
    playbook,
    spec,
    edit,
    state.select,
    setRemovingIds,
  );
  const showFirstError = () => {
    const blocker = findSaveBlocker(issues, invalidDrafts);
    if (blocker) state.showIssue(blocker.ownerId, blocker.tab);
  };

  const handleSave = async () => {
    if (!editing) return;
    const toSave = { ...playbook, modified: new Date().toISOString() };
    const validation = validatePlaybookJson(JSON.stringify(toSave));
    if (!validation.valid) {
      toast.error(validation.error ?? "Invalid playbook");
      return;
    }
    setSaving(true);
    try {
      await onSave(toSave, draft.mappingDraft());
      leaveEditing();
    } catch {
      // onSave shows the error, and the draft stays for a retry.
    } finally {
      setSaving(false);
    }
  };

  // Leaving edit mode may not change the route, so the router blocker cannot ask.
  const handleCancel = () => {
    if (dirty && !window.confirm("You have unsaved changes. Discard them?"))
      return;
    leaveEditing();
  };

  const workspace: Workspace = {
    editing,
    isNew,
    bindings,
    mapping: draft.mapping,
    issues,
    change: draft.change,
    jsonDrafts: draft.jsonDrafts,
    setJsonDraft: draft.setJsonDraft,
    focusStep: (stepId) => {
      state.select([stepId]);
      void fitView({ ...ANIMATED_FIT_VIEW_OPTIONS, nodes: [{ id: stepId }] });
    },
  };
  const removingNames = removingIds?.map(
    (id) => playbook.workflow[id]?.name || id,
  );
  const heading = title ?? base.name;
  const editButton = canEdit && (
    <Button $variant={ThemeVariant.Primary} $ghost onClick={draft.start}>
      <Icon $icon={IconPencil} />
      Edit
    </Button>
  );

  return (
    <WorkspaceContext value={workspace}>
      <DetailPage inert={saving}>
        <DetailHeader>
          <TitleRow>
            {leading}
            <PageTitle title={heading}>{heading}</PageTitle>
            {editing && errors > 0 && (
              <Badge
                $variant={ThemeVariant.Error}
                $isClickable
                title="SOARCA rejects the playbook until these are fixed. Click to show the first one"
                onClick={showFirstError}
              >
                {errors} {errors === 1 ? "error" : "errors"}
              </Badge>
            )}
            {editing && warnings > 0 && (
              <Badge
                $variant={ThemeVariant.Warning}
                title="Select the playbook or a step to see its warnings"
              >
                {warnings} {warnings === 1 ? "warning" : "warnings"}
              </Badge>
            )}
          </TitleRow>
          <Spacer $direction="horizontal" $gap="sm">
            {editing ? (
              <>
                <Button
                  $variant={ThemeVariant.Primary}
                  $ghost
                  onClick={handleCancel}
                  disabled={saving}
                >
                  <Icon $icon={IconX} />
                  Cancel
                </Button>
                <Button
                  $variant={ThemeVariant.Success}
                  $ghost
                  onClick={() => void handleSave()}
                  disabled={saving || !dirty || errors > 0}
                >
                  <Icon $icon={IconDeviceFloppy} />
                  {isNew ? "Create" : "Save"}
                </Button>
              </>
            ) : actions ? (
              actions(editButton)
            ) : (
              editButton
            )}
          </Spacer>
        </DetailHeader>
        <WorkspacePanels
          playbook={playbook}
          spec={spec}
          state={state}
          selected={selected}
          onRemoveStep={
            editing ? (stepId) => setRemovingIds([stepId]) : undefined
          }
        >
          {editing && (
            <PaletteOverlay>
              <StepPalette
                playbook={playbook}
                spec={spec}
                onAddStep={diagramEditor.onAddStep}
                onAutoLayout={diagramEditor.onAutoLayout}
              />
            </PaletteOverlay>
          )}
          <FlowCanvas
            playbook={playbook}
            spec={spec}
            editor={editing ? diagramEditor : undefined}
            selectedIds={selected}
            onSelect={state.select}
          />
        </WorkspacePanels>
        {removingIds && removingNames && (
          <ConfirmDialog
            $isOpen
            $title={removingIds.length === 1 ? "Delete step" : "Delete steps"}
            $description={
              removingIds.length === 1
                ? `Delete "${removingNames[0]}" and its connections?`
                : `Delete ${removingIds.length} steps and their connections?`
            }
            $confirmLabel="Delete"
            $cancelLabel="Cancel"
            $confirmVariant={ThemeVariant.Error}
            $onCancel={() => setRemovingIds(undefined)}
            $onConfirm={() => {
              edit((p) => removeSteps(p, removingIds));
              setRemovingIds(undefined);
            }}
          />
        )}
      </DetailPage>
    </WorkspaceContext>
  );
};

/**
 * The playbook page: the diagram between the step and playbook panels. Edit
 * switches both panels and the diagram to one draft that Save stores at once.
 */
export const PlaybookWorkspace: React.FC<Props> = (props) => {
  const spec = getSpec(props.playbook.spec_version);
  if (!spec) return <UnsupportedSpec version={props.playbook.spec_version} />;
  return (
    <ReactFlowProvider>
      <WorkspaceContent {...props} baseSpec={spec} />
    </ReactFlowProvider>
  );
};
