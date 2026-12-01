import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRef } from "react";
import toast from "react-hot-toast";

import { playbookQueries } from "@/api/playbookQueries";
import { createPlaybook, updatePlaybook } from "@/api/playbooks";
import { deletePlaybookMapping, savePlaybookMapping } from "@/api/store";
import { storeQueries } from "@/api/storeQueries";
import { ApiError, formatErrorForToast } from "@/api/utils";
import type { MappingSource, Playbook } from "@/types";

export type MappingDraft = {
  variables: Record<string, MappingSource>;
  /** The mapping version the draft started from. */
  version: number;
  changed: boolean;
};

const saveMapping = async (playbookId: string, mapping: MappingDraft) => {
  if (!mapping.changed) return;
  try {
    if (Object.keys(mapping.variables).length)
      await savePlaybookMapping(playbookId, mapping.version, mapping.variables);
    else await deletePlaybookMapping(playbookId);
  } catch (error) {
    throw new Error(
      `The playbook was saved, but its resource mappings were not. ${error instanceof Error ? error.message : ""}`,
      { cause: error },
    );
  }
};

type SaveRequest = { data: Playbook; mapping: MappingDraft };

/**
 * Saves a playbook and its resource mapping. Without an id the first save
 * creates the playbook, and a retry after that updates it.
 */
export const useSavePlaybook = (playbookId?: string) => {
  const queryClient = useQueryClient();
  const createdId = useRef<string>(undefined);
  const isNew = !playbookId;

  const mutation = useMutation({
    mutationFn: async ({ data, mapping }: SaveRequest) => {
      const id = playbookId ?? createdId.current;
      const saved = id
        ? await updatePlaybook(id, { ...data, id })
        : await createPlaybook(data);
      createdId.current = saved.id;
      await saveMapping(saved.id, mapping);
      return saved;
    },
    onSuccess: (saved) => {
      queryClient.setQueryData(
        playbookQueries.detail(saved.id).queryKey,
        saved,
      );
      toast.success(
        isNew
          ? "Playbook created successfully!"
          : "Playbook updated successfully!",
      );
    },
    onError: (error: Error) =>
      toast.error(
        error instanceof ApiError
          ? formatErrorForToast(
              error,
              isNew ? "Failed to create playbook" : "Failed to update playbook",
            )
          : error.message,
      ),
    onSettled: () => {
      void queryClient.invalidateQueries({
        queryKey: playbookQueries.list().queryKey,
      });
      const id = playbookId ?? createdId.current;
      if (!id) return;
      for (const query of [
        playbookQueries.detail(id),
        storeQueries.mapping(id),
        storeQueries.resolve(id),
      ])
        void queryClient.invalidateQueries({ queryKey: query.queryKey });
    },
  });

  return (data: Playbook, mapping: MappingDraft) =>
    mutation.mutateAsync({ data, mapping });
};
