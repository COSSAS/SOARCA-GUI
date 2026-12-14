import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";

import { mappingSources, sameMappingSources } from "@/api/mappingSources";
import { storeQueries } from "@/api/storeQueries";
import { getErrorFromApiResponse } from "@/api/utils";
import { useAuth } from "@/auth/AuthContext";
import { Permissions, STORED_RESOURCES_AVAILABLE } from "@/auth/permissions";
import type { Playbook } from "@/types";

import { setPositions } from "../visual-editor/model/coordinates";
import type { EditPlaybook } from "../visual-editor/model/editor";
import { getPositions } from "../visual-editor/model/layout";
import type { CacaoSpec } from "../visual-editor/model/specs";
import {
  getInvalidDrafts,
  type JsonDraft,
} from "../visual-editor/panels/jsonDrafts";
import { useUnsavedChanges } from "./useUnsavedChanges";
import type { MappingDraft } from "./useSavePlaybook";
import type { Bindings, WorkspaceChange } from "./workspaceContext";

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
  const { can } = useAuth();
  const [draft, setDraft] = useState<Draft | undefined>(() =>
    initialEditing ? startDraft(base, baseSpec) : undefined,
  );
  const [jsonDrafts, setJsonDrafts] = useState<Record<string, JsonDraft>>({});

  const playbookId = isNew ? undefined : base.id;
  const canRead = STORED_RESOURCES_AVAILABLE && can(Permissions.MappingRead);
  const canWrite = STORED_RESOURCES_AVAILABLE && can(Permissions.MappingWrite);
  const mappingQuery = useQuery({
    ...storeQueries.mapping(playbookId ?? ""),
    enabled: !!playbookId && canRead,
  });
  const mappingData = STORED_RESOURCES_AVAILABLE
    ? mappingQuery.data
    : undefined;
  const mappingError =
    canRead && mappingQuery.isError
      ? getErrorFromApiResponse(mappingQuery.error).message ||
        "Could not load stored resource mappings."
      : undefined;
  const mappingLoaded = !playbookId || mappingData !== undefined;
  const savedMapping = useMemo(
    () => mappingSources(mappingData?.variables),
    [mappingData?.variables],
  );
  const mapping = {
    saved: savedMapping,
    version: mappingData?.version ?? 0,
    canRead,
    canEdit: canRead && canWrite && mappingLoaded && !mappingError,
    loading:
      !!playbookId && canRead && mappingData === undefined && !mappingError,
    error: mappingError,
    known:
      !STORED_RESOURCES_AVAILABLE ||
      !playbookId ||
      (canRead && mappingLoaded && !mappingError),
    retry: () => void mappingQuery.refetch(),
  };

  const bindings = draft?.bindings ?? mapping.saved;
  const mappingChanged =
    !!draft?.bindings &&
    !sameMappingSources(draft.bindings, draft.mappingBase?.sources ?? {});
  const hasInvalidJson =
    getInvalidDrafts(jsonDrafts, draft?.playbook ?? base).length > 0;
  const dirty =
    !!draft &&
    (draft.playbook !== draft.original || mappingChanged || hasInvalidJson);
  const { markSaved, leaveDialog } = useUnsavedChanges(dirty);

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
      // A failed refetch blocks new mapping edits but must not drop the ones
      // already made, so this only checks the permission.
      changed:
        canWrite &&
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
    leaveDialog,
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
