import { IconDeviceFloppy, IconPencil, IconX } from "@tabler/icons-react";
import { ReactFlowProvider } from "@xyflow/react";
import { useMemo, useState } from "react";
import toast from "react-hot-toast";

import {
  Badge,
  Button,
  ConfirmDialog,
  Icon,
  Notice,
  Spacer,
  Text,
  ThemeVariant,
} from "@/components";
import type { Playbook } from "@/types";

import {
  DetailHeader,
  DetailPage,
  PageTitle,
  TitleRow,
  PaletteOverlay,
  WorkspaceScroll,
} from "./Workspace.styles";
import { validatePlaybookJson } from "../utils";
import { FlowCanvas } from "../visual-editor/canvas/FlowCanvas";
import { removeSteps } from "../visual-editor/model/edits";
import { findSaveBlocker, getAllIssues } from "../visual-editor/model/rules";
import {
  getSpec,
  SUPPORTED_SPEC_VERSIONS,
  type CacaoSpec,
} from "../visual-editor/model/specs";
import { getInvalidDrafts } from "../visual-editor/panels/jsonDrafts";
import { StepPalette } from "../visual-editor/panels/StepPalette";
import { WorkspaceContext, type Workspace } from "./workspaceContext";
import { useDiagramEditor } from "./useDiagramEditor";
import { usePlaybookDraft } from "./usePlaybookDraft";
import type { MappingDraft } from "./useSavePlaybook";
import { useWorkspaceState } from "./useWorkspaceState";
import { WorkspacePanels } from "./WorkspacePanels";

type Confirm = { type: "cancel" } | { type: "deleteSteps"; ids: string[] };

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
  /** Rejects when the save fails. The workspace shows the error. */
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
  const [saveError, setSaveError] = useState<string>();
  const [confirm, setConfirm] = useState<Confirm>();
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

  const mappedVariables = useMemo(
    () => new Set(Object.keys(bindings)),
    [bindings],
  );
  const issues = useMemo(
    () => getAllIssues(playbook, spec, mappedVariables),
    [playbook, spec, mappedVariables],
  );
  const invalidDrafts = getInvalidDrafts(draft.jsonDrafts, playbook);
  const errors =
    issues.filter((issue) => issue.blocking).length + invalidDrafts.length;
  const warnings = issues.filter((issue) => !issue.blocking).length;

  const leaveEditing = () => {
    setSaveError(undefined);
    draft.stop();
    onDone?.();
  };

  const diagramEditor = useDiagramEditor(
    playbook,
    spec,
    edit,
    state.select,
    (ids) => setConfirm({ type: "deleteSteps", ids }),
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
    setSaveError(undefined);
    try {
      await onSave(toSave, draft.mappingDraft());
      leaveEditing();
    } catch (error) {
      // The draft stays for a retry.
      setSaveError(
        error instanceof Error ? error.message : "Could not save the playbook.",
      );
    } finally {
      setSaving(false);
    }
  };

  // Leaving edit mode may not change the route, so the router blocker cannot ask.
  const handleCancel = () => {
    if (dirty) setConfirm({ type: "cancel" });
    else leaveEditing();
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
  };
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
          <Spacer $direction="horizontal" $gap="sm" $wrap>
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
        {editing && saveError && (
          <Notice variant={ThemeVariant.Error} message={saveError} />
        )}
        <WorkspaceScroll
          horizontalOnly
          fillHeight
          aria-label="Playbook workspace"
        >
          <WorkspacePanels
            playbook={playbook}
            spec={spec}
            state={state}
            selected={selected}
            onRemoveStep={
              editing
                ? (stepId) => setConfirm({ type: "deleteSteps", ids: [stepId] })
                : undefined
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
              mappedVariables={mappedVariables}
              editor={editing ? diagramEditor : undefined}
              selectedIds={selected}
              onSelect={state.select}
              onOpenStep={state.openStep}
            />
          </WorkspacePanels>
        </WorkspaceScroll>
        {confirm && (
          <ConfirmDialog
            $isOpen
            $title={
              confirm.type === "cancel"
                ? "Discard changes"
                : confirm.ids.length === 1
                  ? "Delete step"
                  : "Delete steps"
            }
            $description={
              confirm.type === "cancel"
                ? "You have unsaved changes. Discard them?"
                : confirm.ids.length === 1
                  ? `Delete "${playbook.workflow[confirm.ids[0]]?.name || confirm.ids[0]}" and its connections?`
                  : `Delete ${confirm.ids.length} steps and their connections?`
            }
            $confirmLabel={confirm.type === "cancel" ? "Discard" : "Delete"}
            $cancelLabel="Cancel"
            $confirmVariant={ThemeVariant.Error}
            $onCancel={() => setConfirm(undefined)}
            $onConfirm={() => {
              if (confirm.type === "cancel") leaveEditing();
              else edit((p) => removeSteps(p, confirm.ids));
              setConfirm(undefined);
            }}
          />
        )}
        {draft.leaveDialog}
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
  if (!spec)
    return (
      <Text>
        This playbook uses{" "}
        {props.playbook.spec_version || "an unknown spec version"}. The editor
        supports {SUPPORTED_SPEC_VERSIONS.join(", ")}.
      </Text>
    );
  return (
    <ReactFlowProvider>
      <WorkspaceContent {...props} baseSpec={spec} />
    </ReactFlowProvider>
  );
};
