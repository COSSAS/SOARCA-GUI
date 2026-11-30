import type { Playbook } from "@/types";

import { PLAYBOOK_OWNER } from "../model/rules";
import type { PanelTab } from "../model/specs";

/**
 * Text typed in a JSON box. The workspace keeps it, not the box, so invalid
 * JSON survives switching tabs or steps and can block saving.
 */
export type JsonDraft = {
  ownerId: string;
  tab: PanelTab;
  text: string;
  error?: string;
};

/** Drafts with invalid JSON whose step or playbook still exists. */
export const getInvalidDrafts = (
  drafts: Record<string, JsonDraft>,
  playbook: Playbook,
): JsonDraft[] =>
  Object.values(drafts).filter(
    (draft) =>
      draft.error &&
      (draft.ownerId === PLAYBOOK_OWNER || draft.ownerId in playbook.workflow),
  );
