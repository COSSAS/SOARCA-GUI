import { ThemeVariant } from "@/components/utils";
import type { Playbook, Step } from "@/types";

import { getStepFields, isEmptyValue } from "./fields";
import { getReferenceOptions, SOARCA_SOURCES } from "./references";
import {
  CONDITION_HINT,
  isConditionSupported,
  isStepTypeSupported,
} from "./soarca";
import type {
  CacaoSpec,
  ConnectionKind,
  Field,
  PanelTab,
  ReferenceSource,
  StepColor,
  StepTypeDefinition,
} from "./specs";

/** Short names of the connections, as shown on the ports. */
export const CONNECTION_LABELS: Record<ConnectionKind, string> = {
  on_completion: "next",
  on_success: "success",
  on_failure: "failure",
  on_true: "true",
  on_false: "false",
  next_steps: "branches",
  cases: "case",
};

/** Colour of each connection, used by both its edges and its ports. Fan-out connections take the colour of their step type. */
export const CONNECTION_COLORS: Record<ConnectionKind, StepColor> = {
  on_completion: ThemeVariant.Primary,
  on_success: ThemeVariant.Success,
  on_failure: ThemeVariant.Error,
  on_true: ThemeVariant.Success,
  on_false: ThemeVariant.Error,
  next_steps: ThemeVariant.Accent,
  cases: "orange",
};

export const countLinks = (step: Step, kind: ConnectionKind): number => {
  if (kind === "cases") return Object.keys(step.cases ?? {}).length;
  if (kind === "next_steps") return step.next_steps?.length ?? 0;
  return step[kind] ? 1 : 0;
};

/** One arrow in the diagram: `source` points to `target` through `kind` (and the case `key` for switches). */
export type Link = {
  source: string;
  kind: ConnectionKind;
  key?: string;
  target: string;
};

/** All outgoing links of a step, for the connections its type allows. */
export const getLinks = (
  stepId: string,
  step: Step,
  definition: StepTypeDefinition | undefined,
): Link[] =>
  (definition?.connections ?? []).flatMap((kind): Link[] => {
    if (kind === "cases") {
      return Object.entries(step.cases ?? {}).map(([key, target]) => ({
        source: stepId,
        kind,
        key,
        target,
      }));
    }
    if (kind === "next_steps") {
      return (step.next_steps ?? []).map((target) => ({
        source: stepId,
        kind,
        target,
      }));
    }
    const target = step[kind];
    return target ? [{ source: stepId, kind, target }] : [];
  });

export const getAllLinks = (playbook: Playbook, spec: CacaoSpec): Link[] =>
  Object.entries(playbook.workflow).flatMap(([id, step]) =>
    getLinks(id, step, spec.stepTypes[step.type]),
  );

/** Connections that cannot be used because a conflicting one is already set, e.g. `on_success` when `on_completion` is set. */
export const getBlockedConnections = (
  step: Step,
  spec: CacaoSpec,
): ConnectionKind[] =>
  Object.entries(spec.conflicts).flatMap(([kind, blocks]) =>
    countLinks(step, kind as ConnectionKind) > 0 ? (blocks ?? []) : [],
  );

/**
 * A problem shown next to a field, or on the whole step when `field` is undefined.
 * Blocking issues prevent saving, the others are warnings.
 */
export type Issue = {
  /** Path from the step or playbook, e.g. "commands.0.command". */
  field?: string;
  tab?: PanelTab;
  message: string;
  blocking: boolean;
};

/** The step and playbook a field belongs to, for the checks that look up other parts. */
type Context = { playbook: Playbook; step?: Step };

const PLAYBOOK_SOURCES: ReferenceSource[] = ["agents", "targets", "auth"];

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const getMappedStepIssues = (
  step: Step,
  mappedVariables: ReadonlySet<string>,
): Issue[] => {
  const issues: Issue[] = [];
  for (const ref of step.out_args ?? [])
    if (mappedVariables.has(ref))
      issues.push({
        field: "out_args",
        tab: "variables",
        message: `${ref} is mapped and cannot be written by this step`,
        blocking: false,
      });
  for (const ref of Object.keys(step.step_variables ?? {}))
    if (mappedVariables.has(ref))
      issues.push({
        field: `step_variables.${ref}.type`,
        tab: "variables",
        message: `${ref} is mapped but this step defines a variable with the same name`,
        blocking: false,
      });
  for (const extension of Object.values(step.step_extensions ?? {}))
    if (
      isRecord(extension) &&
      extension.type === "soarca-assignment" &&
      typeof extension.variable === "string" &&
      mappedVariables.has(extension.variable)
    )
      issues.push({
        message: `${extension.variable} is mapped and this step assigns to it`,
        tab: "advanced",
        blocking: false,
      });
  return issues;
};

/** Whether the field is required, also by the `type` and other fields of the entry it is in. */
export const isRequired = (
  field: Field,
  entryType: unknown,
  entry?: Record<string, unknown>,
): boolean =>
  !(field.requiredUnless && entry?.[field.requiredUnless]) &&
  (!!field.required ||
    (typeof entryType === "string" &&
      !!field.requiredForTypes?.includes(entryType)));

/** An undefined agent, target or authentication blocks. A value SOARCA cannot run only warns. */
const getReferenceIssue = (
  field: Field,
  value: unknown,
  context: Context,
): Pick<Issue, "message" | "blocking"> | undefined => {
  const source = field.source;
  if (!source || isEmptyValue(value)) return undefined;
  const isSoarca = SOARCA_SOURCES.includes(source);
  if (!isSoarca && !PLAYBOOK_SOURCES.includes(source)) return undefined;

  const known = getReferenceOptions(context.playbook, source, context.step).map(
    (option) => option.value,
  );
  const missing = [value].flat().find((item) => !known.includes(String(item)));
  if (missing === undefined) return undefined;
  return isSoarca
    ? { message: `SOARCA cannot run "${missing}" here`, blocking: false }
    : {
        message: `"${missing}" is not defined in this playbook`,
        blocking: true,
      };
};

/**
 * Validates one field, recursing into entry lists (`field.entry`). Exported so
 * entry modals run the same checks as the live workspace.
 */
export const getFieldIssues = (
  value: Record<string, unknown>,
  field: Field,
  tab: PanelTab,
  context: Context,
  path = "",
): Issue[] => {
  const fieldValue = value[field.key];
  const at = path + field.key;
  const issue = (message: string, blocking = true): Issue[] => [
    { field: at, tab, message, blocking },
  ];

  // Stored mapped targets represent a mapped address using a single empty placeholder [""].
  const emptyAddress =
    field.kind === "address" &&
    fieldValue !== null &&
    typeof fieldValue === "object" &&
    !Array.isArray(fieldValue) &&
    !Object.values(fieldValue).some(
      (addresses) =>
        Array.isArray(addresses) &&
        addresses.length > 0 &&
        ((addresses.length === 1 && addresses[0] === "") ||
          (typeof addresses[0] === "string" && !!addresses[0].trim())),
    );
  if (
    isRequired(field, value.type, value) &&
    (isEmptyValue(fieldValue) || emptyAddress)
  )
    return issue(`${field.label} is required`);

  if (typeof fieldValue === "number") {
    // CACAO number fields are integers, and SOARCA cannot read 1.5 into them.
    if (field.kind === "number" && !Number.isInteger(fieldValue))
      return issue(`${field.label} must be a whole number`);
    if (field.min !== undefined && fieldValue < field.min)
      return issue(`${field.label} must be at least ${field.min}`);
    if (field.max !== undefined && fieldValue > field.max)
      return issue(`${field.label} must be at most ${field.max}`);
  }

  const reference = getReferenceIssue(field, fieldValue, context);
  if (reference) return issue(reference.message, reference.blocking);

  const entryFields = field.entry;
  if (entryFields && fieldValue && typeof fieldValue === "object")
    return Object.entries(fieldValue).flatMap(([id, entry]) =>
      isRecord(entry)
        ? entryFields.flatMap((entryField) =>
            getFieldIssues(entry, entryField, tab, context, `${at}.${id}.`),
          )
        : [],
    );

  return [];
};

/** Steps whose link goes back to a step before them, found from the start step. SOARCA rejects loops. */
const findLoopSteps = (playbook: Playbook, spec: CacaoSpec): Set<string> => {
  const loopSteps = new Set<string>();
  const done = new Set<string>();
  const onPath = new Set<string>();

  const visit = (id: string) => {
    const step = playbook.workflow[id];
    if (!step || done.has(id)) return;
    onPath.add(id);
    for (const { target } of getLinks(id, step, spec.stepTypes[step.type])) {
      if (onPath.has(target)) loopSteps.add(id);
      else visit(target);
    }
    onPath.delete(id);
    done.add(id);
  };

  if (playbook.workflow_start) visit(playbook.workflow_start);
  return loopSteps;
};

const getLinkIssues = (
  stepId: string,
  step: Step,
  definition: StepTypeDefinition,
): Issue[] => {
  const missing = definition.connections.flatMap((kind): Issue[] => {
    const min = definition.minLinks?.[kind];
    if (min === undefined || countLinks(step, kind) >= min) return [];
    const label = CONNECTION_LABELS[kind];
    return [
      {
        message:
          min === 1
            ? `Needs a "${label}" connection`
            : `Needs at least ${min} "${label}" connections`,
        blocking: true,
      },
    ];
  });
  if (missing.length) return missing;

  const isDeadEnd =
    step.type !== "end" && getLinks(stepId, step, definition).length === 0;
  return isDeadEnd
    ? [{ message: "Connect this step to a next step", blocking: true }]
    : [];
};

const getStepIssues = (
  stepId: string,
  context: Context & { step: Step },
  spec: CacaoSpec,
  inLoop: boolean,
  mappedVariables: ReadonlySet<string>,
): Issue[] => {
  const { step } = context;
  const definition = spec.stepTypes[step.type];
  if (!definition)
    return [
      {
        message: `Step type "${step.type}" is not part of ${spec.version}`,
        blocking: false,
      },
    ];

  const fields = getStepFields(spec, definition);
  const fieldIssues = fields.flatMap((field) =>
    getFieldIssues(step, field, field.tab, context),
  );
  const condition = fields.find((field) => field.key === "condition");
  const conditionIssues: Issue[] =
    condition &&
    step.condition &&
    !fieldIssues.some((issue) => issue.field === "condition") &&
    !isConditionSupported(step.condition)
      ? [
          {
            field: "condition",
            tab: condition.tab,
            message: CONDITION_HINT,
            blocking: false,
          },
        ]
      : [];
  const mappedWrites = getMappedStepIssues(step, mappedVariables);
  const isSet = (kind: ConnectionKind) => countLinks(step, kind) > 0;
  const conflict = (
    Object.entries(spec.conflicts) as [ConnectionKind, ConnectionKind[]][]
  ).find(([kind, blocks]) => isSet(kind) && blocks.some(isSet));
  // SOARCA accepts this and follows only one of the connections, so it warns.
  const conflictIssues: Issue[] = conflict
    ? [
        {
          message: `${[conflict[0], ...conflict[1].filter(isSet)]
            .map((kind) => `"${CONNECTION_LABELS[kind]}"`)
            .join(" and ")} cannot be used together. Remove one.`,
          blocking: false,
        },
      ]
    : [];

  return [
    ...(isStepTypeSupported(step.type)
      ? []
      : [
          {
            message: "SOARCA does not run this step type yet",
            blocking: false,
          },
        ]),
    ...fieldIssues,
    ...conditionIssues,
    ...mappedWrites,
    ...conflictIssues,
    ...getLinkIssues(stepId, step, definition),
    ...(inLoop
      ? [
          {
            message:
              "This connection makes a loop, SOARCA does not allow loops",
            blocking: true,
          },
        ]
      : []),
  ];
};

const getPlaybookIssues = (playbook: Playbook, spec: CacaoSpec): Issue[] => {
  const start = playbook.workflow_start;
  return [
    ...(start && playbook.workflow[start]
      ? []
      : [{ message: "Add a start step", blocking: true }]),
    ...spec.playbookFields.flatMap((field) =>
      getFieldIssues(playbook, field, field.tab, { playbook }),
    ),
  ];
};

/** Owner id of playbook issues and JSON drafts. Steps use their step id. */
export const PLAYBOOK_OWNER = "playbook";

export type OwnedIssue = Issue & { ownerId: string };

/** Issues of the playbook and of every step. */
export const getAllIssues = (
  playbook: Playbook,
  spec: CacaoSpec,
  mappedVariables: ReadonlySet<string> = new Set(),
): OwnedIssue[] => {
  const loopSteps = findLoopSteps(playbook, spec);
  return [
    ...getPlaybookIssues(playbook, spec).map((issue) => ({
      ...issue,
      ownerId: PLAYBOOK_OWNER,
    })),
    ...Object.entries(playbook.workflow).flatMap(([ownerId, step]) =>
      getStepIssues(
        ownerId,
        { playbook, step },
        spec,
        loopSteps.has(ownerId),
        mappedVariables,
      ).map((issue) => ({ ...issue, ownerId })),
    ),
  ];
};

/**
 * The first thing that prevents saving: an issue that SOARCA would reject, or a
 * JSON box with invalid JSON. Warnings never block.
 */
export const findSaveBlocker = (
  issues: OwnedIssue[],
  invalidJson: { ownerId: string; tab: PanelTab }[],
): { ownerId: string; tab?: PanelTab; message: string } | undefined => {
  const blocking = issues.find((issue) => issue.blocking);
  if (blocking) return blocking;
  const [draft] = invalidJson;
  return draft && { ...draft, message: "Fix the invalid JSON" };
};

/** One start step per playbook, and only step types SOARCA can run. */
export const canAddStep = (playbook: Playbook, type: string): boolean =>
  isStepTypeSupported(type) &&
  (type !== "start" ||
    !Object.values(playbook.workflow).some((step) => step.type === "start"));

export const canConnect = (
  playbook: Playbook,
  spec: CacaoSpec,
  link: { source: string; kind: ConnectionKind; target: string },
): boolean => {
  const source = playbook.workflow[link.source];
  const target = playbook.workflow[link.target];
  if (!source || !target || link.source === link.target) return false;
  if (target.type === "start") return false;

  const definition = spec.stepTypes[source.type];
  if (!definition?.connections.includes(link.kind)) return false;
  if (getBlockedConnections(source, spec).includes(link.kind)) return false;
  if (link.kind === "next_steps")
    return !source.next_steps?.includes(link.target);
  return true;
};

/** The step a port points to now. `next_steps` and a new case have none. */
const getCurrentTarget = (step: Step, kind: ConnectionKind, key?: string) => {
  if (kind === "cases") return key ? step.cases?.[key] : undefined;
  if (kind === "next_steps") return undefined;
  return step[kind];
};

/** Targets a port may connect to, excluding its current destination. */
export const getConnectTargets = (
  playbook: Playbook,
  spec: CacaoSpec,
  sourceId: string,
  kind: ConnectionKind,
  key?: string,
): string[] => {
  const source = playbook.workflow[sourceId];
  if (!source) return [];
  const currentTarget = getCurrentTarget(source, kind, key);

  return Object.keys(playbook.workflow).filter(
    (target) =>
      target !== currentTarget &&
      canConnect(playbook, spec, { source: sourceId, kind, target }),
  );
};
