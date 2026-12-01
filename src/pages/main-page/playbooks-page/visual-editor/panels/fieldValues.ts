import type { SearchSelectOption } from "@/components";

import { SOARCA_SOURCES } from "../model/references";
import type { Field } from "../model/specs";
import { useReferenceOptions } from "./panelForm";
import { useWorkspace } from "../../workspace/workspaceContext";

export const formatFieldValue = (value: unknown): string => {
  if (value === undefined || value === null) return "";
  return typeof value === "object"
    ? JSON.stringify(value, null, 2)
    : String(value);
};

export const toStrings = (value: unknown): string[] => {
  if (Array.isArray(value)) return value.map(String);
  if (value === undefined || value === null || value === "") return [];
  return [String(value)];
};

export const toOptions = (values: string[]): SearchSelectOption[] =>
  values.map((value) => ({ value, label: value }));

/** Addresses and headers: `{ name: [values] }`. */
type StringLists = Record<string, string[]>;

export const toStringLists = (value: unknown): StringLists =>
  typeof value === "object" && value !== null && !Array.isArray(value)
    ? Object.fromEntries(
        Object.entries(value).map(([name, values]) => [
          name,
          toStrings(values),
        ]),
      )
    : {};

/**
 * Options of a select field. Values that are not in the options stay
 * selectable and are marked, so opening an imported playbook changes nothing.
 */
export const useFieldOptions = (
  field: Field,
  selected: string[],
): SearchSelectOption[] => {
  const references = useReferenceOptions(field.source);
  const { bindings } = useWorkspace();
  if (!field.source) return toOptions(field.vocabulary ?? []);
  const suffix = SOARCA_SOURCES.includes(field.source)
    ? "(not supported)"
    : "(not defined)";
  const unknown = selected.filter(
    (value) => !references.some((option) => option.value === value),
  );
  return [
    ...references.map((option) =>
      field.key === "out_args" && option.value in bindings
        ? { ...option, label: `${option.label} (mapped, read-only)` }
        : option,
    ),
    ...unknown.map((value) => ({ value, label: `${value} ${suffix}` })),
  ];
};
