import type { TablerIcon } from "@tabler/icons-react";
import type { ThemeVariant } from "@/components/utils";
import type { Theme } from "@/theme/theme";
import type { CacaoResourceKind, Playbook, Step } from "@/types";

/** A theme variant, or one of the extra hues in `theme.colors.hues`. */
export type StepColor = ThemeVariant | keyof Theme["colors"]["hues"];

/** Step fields that point to exactly one other step. */
export type SingleConnection =
  | "on_completion"
  | "on_success"
  | "on_failure"
  | "on_true"
  | "on_false";

/** `cases` and `next_steps` point to many steps, the others to one. */
export type ConnectionKind = SingleConnection | "cases" | "next_steps";

/** Where a reference field gets its options from. */
export type ReferenceSource =
  | "agents"
  | "targets"
  | "auth"
  | "steps"
  | "variables"
  /** What SOARCA can run, see soarca.ts. */
  | "agentTypes"
  | "capabilities"
  | "commandTypes";

export type FieldKind =
  | "text"
  | "textarea"
  | "number"
  | "boolean"
  /** RFC 3339 UTC timestamp. */
  | "timestamp"
  /** List of strings, suggested from `vocabulary` or `source`. */
  | "list"
  /** One id picked from `source`. */
  | "reference"
  /** Variable reference, e.g. `__choice__:value`. */
  | "switch"
  /** Object of entries by id, each edited with `entry` fields. */
  | "entries"
  /** Array of entries, each edited with `entry` fields. */
  | "items"
  /** Value of a variable. The input depends on the `type` of the same entry. */
  | "variable-value"
  /** Target address: one address type with its values, e.g. `{ ipv4: ["10.0.0.1"] }`. */
  | "address"
  /** HTTP headers, e.g. `{ Accept: ["application/json"] }`. */
  | "headers";

type FieldBase = {
  key: string;
  label: string;
  section?: string;
  required?: boolean;
  /** Required only when the `type` of the same entry is one of these. */
  requiredForTypes?: string[];
  /** Not required when this other field of the same entry is set, e.g. `command_b64`. */
  requiredUnless?: string;
  /** Shown only when the `type` of the same entry is one of these. */
  forTypes?: string[];
  /** Limits of a `number` field. */
  min?: number;
  max?: number;
  /** Shown and edited in the code font, e.g. a command. */
  code?: boolean;
  /** Shown as a badge while it is not edited, e.g. a type. */
  badge?: boolean;
  /** Suggested values of an open vocabulary. Other values are allowed. */
  vocabulary?: string[];
  /** Where the options come from. Only these options can be picked. */
  source?: ReferenceSource;
};

export type ValueField = FieldBase & {
  kind: Exclude<FieldKind, "entries" | "items">;
  entry?: never;
};

export type EntryListField = FieldBase & {
  kind: "entries" | "items";
  /** Fields of one entry for `entries` and `items`. Other entry fields use a JSON editor. */
  entry: ValueField[];
  /** Name of one entry in buttons and titles, e.g. "agent". */
  itemLabel?: string;
  /** Entry field that names an entry without a `name`, e.g. a command's text. */
  titleKey?: string;
  /** Entries can also come from stored CACAO objects of this kind. */
  stored?: CacaoResourceKind;
  /** Entries with this flag set are listed elsewhere, e.g. external variables. */
  hiddenFlag?: string;
  /** How "Add" builds a new entry. `id` is only used by `entries`, to turn the typed name into a key. */
  newEntry?: {
    id?: "variable" | "typed-id";
    defaults: Record<string, unknown>;
  };
};

export type Field = ValueField | EntryListField;

export const STEP_TABS = [
  "overview",
  "variables",
  "resources",
  "advanced",
] as const;
export const PLAYBOOK_TABS = [
  "overview",
  "variables",
  "resources",
  "advanced",
] as const;
export type StepTab = (typeof STEP_TABS)[number];
export type PlaybookTab = (typeof PLAYBOOK_TABS)[number];
export type PanelTab = StepTab | PlaybookTab;

export type StepField = Field & { key: keyof Step & string; tab: StepTab };
export type PlaybookField = Field & {
  key: keyof Playbook & string;
  tab: PlaybookTab;
};

export type StepTypeDefinition = {
  label: string;
  color: StepColor;
  icon: TablerIcon;
  /** Outgoing connections, in the order the handles are drawn. */
  connections: ConnectionKind[];
  /** Minimum number of links a connection needs, e.g. parallel needs two next steps. */
  minLinks?: Partial<Record<ConnectionKind, number>>;
  fields: StepField[];
};

/**
 * Everything the editor needs to know about one CACAO version.
 * Add a new file next to cacao-2.0.ts to support another version.
 */
export type CacaoSpec = {
  version: string;
  stepTypes: Record<string, StepTypeDefinition>;
  /** Fields that every step type has. */
  commonFields: StepField[];
  playbookFields: PlaybookField[];
  /**
   * Playbook keys that are generated or edited in the diagram. They are kept on save
   * but not shown in the panel.
   */
  protectedPlaybookKeys: string[];
  /** Connections that cannot be set together on one step. */
  conflicts: Partial<Record<ConnectionKind, ConnectionKind[]>>;
};
