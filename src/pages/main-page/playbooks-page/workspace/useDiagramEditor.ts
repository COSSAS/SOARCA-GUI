import { useReactFlow } from "@xyflow/react";

import type { Playbook } from "@/types";

import { ANIMATED_FIT_VIEW_OPTIONS } from "../visual-editor/canvas/constants";
import {
  setPositions,
  type Position,
} from "../visual-editor/model/coordinates";
import type { CanvasEditor, EditPlaybook } from "../visual-editor/model/editor";
import {
  addStep,
  connect,
  duplicateStep,
  newStepId,
} from "../visual-editor/model/edits";
import {
  autoLayout,
  NODE_GAP,
  NODE_WIDTH,
} from "../visual-editor/model/layout";
import {
  canAddStep,
  canConnect,
  type Link,
} from "../visual-editor/model/rules";
import type { CacaoSpec } from "../visual-editor/model/specs";

const toSize = (measured?: { width?: number; height?: number }) =>
  measured?.width && measured.height
    ? { width: measured.width, height: measured.height }
    : undefined;

/** The diagram edits that need React Flow: new steps, duplicates and the auto layout. */
export const useDiagramEditor = (
  playbook: Playbook,
  spec: CacaoSpec,
  edit: EditPlaybook,
  select: (stepIds: string[]) => void,
  onRemoveSteps: (stepIds: string[]) => void,
): CanvasEditor => {
  const { fitView, getNode, getNodes } = useReactFlow();

  const onAddStep = (
    type: string,
    position: Position,
    from?: Omit<Link, "target">,
  ) => {
    if (!canAddStep(playbook, type)) return;
    if (from) {
      const probe = {
        ...playbook,
        workflow: { ...playbook.workflow, __new__: { type } },
      };
      if (!canConnect(probe as Playbook, spec, { ...from, target: "__new__" }))
        return;
    }
    const id = newStepId(type);
    const step = { type, name: spec.stepTypes[type]?.label ?? type };
    edit((current) => {
      const withStep = addStep(current, id, step, position);
      if (!from) return withStep;
      const link = { ...from, target: id };
      return canConnect(withStep, spec, link)
        ? connect(withStep, link)
        : current;
    });
    select([id]);
  };

  const onDuplicateStep = (stepId: string) => {
    const step = playbook.workflow[stepId];
    const node = getNode(stepId);
    if (!step || step.type === "start" || !node) return;
    const id = newStepId(step.type);
    const position = {
      x: node.position.x + (node.measured?.width ?? NODE_WIDTH) + NODE_GAP,
      y: node.position.y,
    };
    edit((p) => duplicateStep(p, stepId, id, crypto.randomUUID(), position));
    select([id]);
  };

  const onAutoLayout = () => {
    const sizes = Object.fromEntries(
      getNodes().map((node) => [node.id, toSize(node.measured)]),
    );
    edit((p) => setPositions(p, autoLayout(p, spec, sizes)));
    requestAnimationFrame(() => fitView(ANIMATED_FIT_VIEW_OPTIONS));
  };

  return { edit, onAddStep, onDuplicateStep, onAutoLayout, onRemoveSteps };
};
