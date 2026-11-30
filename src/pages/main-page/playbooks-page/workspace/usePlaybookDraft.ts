import { useState } from "react";

import type { Playbook } from "@/types";

import { setPositions } from "../visual-editor/model/coordinates";
import type { EditPlaybook } from "../visual-editor/model/editor";
import { getPositions } from "../visual-editor/model/layout";
import { sameMappingSources } from "@/api/mappingSources";
import type { MappingDraft } from "../visual-editor/model/savePlaybook";
import type { CacaoSpec } from "../visual-editor/model/specs";
import type { JsonDraft } from "../visual-editor/panels/jsonDrafts";
import type {
  Bindings,
  WorkspaceChange,
} from "../visual-editor/panels/workspaceContext";
import { usePlaybookMapping } from "./usePlaybookMapping";
import { useUnsavedChanges } from "./useUnsavedChanges";

type Draft = {
  original: Playbook;
  playbook: Playbook;
  /** Set once the bindings change, with the mapping they started from. */
  bindings?: Bindings;
  mappingBase?: { sources: Bindings; version: number };
};

// Every step gets a stored position, so the auto layout never moves steps the user already sees.
const startDraft = (playbook: Playbook, spec: CacaoSpec): Draft => {
  const original = setPositions(playbook, getPositions(playbook, spec));
  return { original, playbook: original };
};

/**
 * The edit mode copy of a playbook and its resource mapping. Without a draft
 * the saved playbook and mapping show.
 */
export const usePlaybookDraft = (
  base: Playbook,
  baseSpec: CacaoSpec,
  { initialEditing, isNew }: { initialEditing: boolean; isNew: boolean },
) => {
  const [draft, setDraft] = useState<Draft | undefined>(() =>
    initialEditing ? startDraft(base, baseSpec) : undefined,
  );
  const [jsonDrafts, setJsonDrafts] = useState<Record<string, JsonDraft>>({});
  const mapping = usePlaybookMapping(isNew ? undefined : base.id);

  const bindings = draft?.bindings ?? mapping.saved;
  const mappingChanged =
    !!draft?.bindings &&
    !sameMappingSources(draft.bindings, draft.mappingBase?.sources ?? {});
  const dirty =
    !!draft && (draft.playbook !== draft.original || mappingChanged);
  const markSaved = useUnsavedChanges(dirty);

  const change = ({ playbook, bindings: changeBindings }: WorkspaceChange) =>
    setDraft(
      (current) =>
        current && {
          ...current,
          playbook: playbook ? playbook(current.playbook) : current.playbook,
          bindings: changeBindings
            ? changeBindings(current.bindings ?? mapping.saved)
            : current.bindings,
          mappingBase:
            current.mappingBase ??
            (changeBindings
              ? { sources: mapping.saved, version: mapping.version }
              : undefined),
        },
    );
  const edit: EditPlaybook = (changePlaybook) =>
    change({ playbook: changePlaybook });

  // Only external variables can have a source, so bindings left without one are dropped.
  const mappingDraft = (): MappingDraft => {
    const declared = draft?.playbook.playbook_variables ?? {};
    const variables = Object.fromEntries(
      Object.entries(bindings).filter(
        ([name]) => declared[name]?.external === true,
      ),
    );
    return {
      variables,
      version: draft?.mappingBase?.version ?? mapping.version,
      changed:
        mapping.canEdit &&
        !sameMappingSources(
          variables,
          draft?.mappingBase?.sources ?? mapping.saved,
        ),
    };
  };

  return {
    editing: !!draft,
    playbook: draft?.playbook ?? base,
    bindings,
    mapping,
    dirty,
    jsonDrafts,
    setJsonDraft: (id: string, next: JsonDraft) =>
      setJsonDrafts((current) => ({ ...current, [id]: next })),
    change,
    edit,
    mappingDraft,
    start: () => setDraft(startDraft(base, baseSpec)),
    stop: () => {
      markSaved();
      setDraft(undefined);
      setJsonDrafts({});
    },
  };
};
