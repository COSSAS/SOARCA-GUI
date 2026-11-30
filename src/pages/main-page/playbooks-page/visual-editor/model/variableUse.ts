import type { Step } from "@/types";

export type VariableUse = {
  /** Variables the step reads: its in_args and every other variable its content uses. */
  inputs: string[];
  /** Names in out_args. */
  outputs: string[];
};

const VARIABLE_REFERENCE = /__[A-Za-z0-9_]+__/g;
// Fields that name or link the step rather than use a value at run time.
const IGNORED_KEYS = new Set([
  "name",
  "description",
  "step_variables",
  "in_args",
  "out_args",
  "external_references",
]);

/**
 * SOARCA fills in any `__name__` it finds in a step, whether or not in_args lists
 * it, so both count as inputs. Step variables stay inside the step.
 */
export const getVariableUse = (step: Step): VariableUse => {
  const outputs = step.out_args ?? [];
  const content = JSON.stringify(step, (key, value: unknown) =>
    IGNORED_KEYS.has(key) ? undefined : value,
  );
  const own = new Set([...Object.keys(step.step_variables ?? {}), ...outputs]);
  const inputs = [
    ...new Set([
      ...(step.in_args ?? []),
      ...(content.match(VARIABLE_REFERENCE) ?? []).filter(
        (name) => !own.has(name),
      ),
    ]),
  ];
  return { inputs, outputs };
};

export const usesVariables = (use: VariableUse) =>
  use.inputs.length + use.outputs.length > 0;
