import { createContext, useContext } from "react";

import type { MappingSource, Playbook } from "@/types";

import type { OwnedIssue } from "../visual-editor/model/rules";
import type { JsonDraft } from "../visual-editor/panels/jsonDrafts";

export type Bindings = Record<string, MappingSource>;

/** One user action. Both parts are applied to the draft together. */
export type WorkspaceChange = {
  playbook?: (current: Playbook) => Playbook;
  bindings?: (current: Bindings) => Bindings;
};

/** What the stored resource mapping allows. */
type MappingAccess = {
  canRead: boolean;
  /** The mapping can be read, written and has been loaded. */
  canEdit: boolean;
  loading: boolean;
  error?: string;
  /** The saved mapping is loaded, so a variable without a binding really has no source. */
  known: boolean;
  retry: () => void;
};

/** What the playbook and step panels share. */
export type Workspace = {
  /** The playbook is in edit mode. Otherwise every field is read-only. */
  editing: boolean;
  /** The playbook has not been created yet, so its CACAO version can change. */
  isNew: boolean;
  bindings: Bindings;
  mapping: MappingAccess;
  /** Issues of the playbook and of every step, with the bindings taken into account. */
  issues: OwnedIssue[];
  /** Applies a change to the draft. Does nothing outside edit mode. */
  change: (change: WorkspaceChange) => void;
  jsonDrafts: Record<string, JsonDraft>;
  setJsonDraft: (id: string, draft: JsonDraft) => void;
};

export const WorkspaceContext = createContext<Workspace | undefined>(undefined);

export const useWorkspace = (): Workspace => {
  const workspace = useContext(WorkspaceContext);
  if (!workspace)
    throw new Error("useWorkspace must be used inside a WorkspaceContext");
  return workspace;
};
