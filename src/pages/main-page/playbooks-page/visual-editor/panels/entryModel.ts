import { isEmptyValue } from "../model/fields";
import type { Issue } from "../model/rules";
import { isRequired } from "../model/rules";
import type { Field } from "../model/specs";

export type Entry = Record<string, unknown>;
type EntryPair = [id: string, entry: Entry];

const isEntry = (value: unknown): value is Entry =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** `items` are an array and `entries` an object by id. Both are edited as [id, entry] pairs. */
export const readEntries = (value: unknown, isList: boolean): EntryPair[] => {
  const toPair = (id: string, entry: unknown): EntryPair => [
    id,
    isEntry(entry) ? entry : {},
  ];
  if (isList)
    return Array.isArray(value)
      ? value.map((entry, i) => toPair(String(i), entry))
      : [];
  return isEntry(value)
    ? Object.entries(value).map(([id, entry]) => toPair(id, entry))
    : [];
};

export const writeEntries = (pairs: EntryPair[], isList: boolean): unknown =>
  isList ? pairs.map(([, entry]) => entry) : Object.fromEntries(pairs);

/** Variables are keyed by their name. Agents, targets and authentication by a generated id. */
export const isVariableField = (field: Field) =>
  field.newEntry?.id === "variable";

export const variableId = (name: string) =>
  `__${name
    .trim()
    .replace(/^_+|_+$/g, "")
    .replace(/\s+/g, "_")}__`;

/** CACAO ids start with the object type, which the user may change before saving. */
export const generatedEntryId = (field: Field, entry: Entry) =>
  `${getEntryType(entry) ?? field.newEntry?.defaults.type}--${crypto.randomUUID()}`;

export const getItemLabel = (field: Field) =>
  field.itemLabel ?? field.label.toLowerCase();

const capitalize = (text: string) =>
  text.charAt(0).toUpperCase() + text.slice(1);

export const getEntryTitle = (
  field: Field,
  [id, entry]: EntryPair,
  index: number,
) => {
  if (typeof entry.name === "string" && entry.name) return entry.name;
  const title = field.titleKey && entry[field.titleKey];
  if (typeof title === "string" && title.trim()) return title;
  return field.kind === "items"
    ? `${capitalize(getItemLabel(field))} ${index + 1}`
    : id;
};

export const getEntryType = (entry: Entry) =>
  typeof entry.type === "string" ? entry.type : undefined;

/** The fields that apply to the entry's type. */
export const getVisibleFields = (fields: Field[], entry: Entry) => {
  const type = getEntryType(entry);
  return fields.filter(
    (field) => !field.forTypes || (!!type && field.forTypes.includes(type)),
  );
};

/** Required fields left empty, as issues at `path.key` so each shows under its input. */
export const getMissingFields = (
  fields: Field[],
  entry: Entry,
  path: string,
): Issue[] =>
  getVisibleFields(fields, entry)
    .filter(
      (field) =>
        isRequired(field, entry.type, entry) && isEmptyValue(entry[field.key]),
    )
    .map((field) => ({
      field: `${path}.${field.key}`,
      message: `${field.label} is required`,
      blocking: true,
    }));
