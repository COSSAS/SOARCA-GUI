import { useState } from "react";
import { useNavigate } from "react-router";

import { PATHS } from "@/utils";

import { PlaybookWorkspace } from "./workspace/PlaybookWorkspace";
import { useSavePlaybook } from "./workspace/useSavePlaybook";
import { createEmptyPlaybook } from "./visual-editor/model/edits";
import { LATEST_SPEC } from "./visual-editor/model/specs";

export const PlaybookVisualCreatePage: React.FC = () => {
  const navigate = useNavigate();
  const [initial] = useState(() => createEmptyPlaybook(LATEST_SPEC.version));
  const save = useSavePlaybook();

  return (
    <PlaybookWorkspace
      playbook={initial}
      title="New playbook"
      initialEditing
      isNew
      onSave={save}
      onDone={() => navigate(PATHS.PLAYBOOKS.BASE)}
    />
  );
};
