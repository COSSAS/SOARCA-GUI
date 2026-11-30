import { deletePlaybookMapping, savePlaybookMapping } from "@/api/store";
import type { MappingSource } from "@/types";

export type MappingDraft = {
  variables: Record<string, MappingSource>;
  /** The mapping version the draft started from. */
  version: number;
  changed: boolean;
};

/**
 * Saves the mapping of an already saved playbook. A retry repeats the PUT
 * with the same version, so a mapping that did save answers 409.
 */
export const saveMapping = async (
  playbookId: string,
  mapping: MappingDraft,
) => {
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
