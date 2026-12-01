import { useCallback, useEffect, useRef } from "react";
import { useBlocker } from "react-router";

import { ConfirmDialog, ThemeVariant } from "@/components";

export const useUnsavedChanges = (hasChanges: boolean) => {
  const saved = useRef(false);
  const blocker = useBlocker(
    useCallback(() => hasChanges && !saved.current, [hasChanges]),
  );

  useEffect(() => {
    if (!hasChanges) return;
    const warnBeforeUnload = (event: BeforeUnloadEvent) => {
      if (saved.current) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warnBeforeUnload);
    return () => window.removeEventListener("beforeunload", warnBeforeUnload);
  }, [hasChanges]);

  // The page can stay open after a save, so the next edit is guarded again.
  useEffect(() => {
    if (!hasChanges) saved.current = false;
  }, [hasChanges]);

  const leaveDialog = (
    <ConfirmDialog
      $isOpen={blocker.state === "blocked"}
      $title="Unsaved changes"
      $description="You have unsaved changes. Leave without saving?"
      $confirmLabel="Leave"
      $cancelLabel="Stay"
      $confirmVariant={ThemeVariant.Error}
      $onCancel={() => blocker.reset?.()}
      $onConfirm={() => blocker.proceed?.()}
    />
  );

  return {
    markSaved: () => {
      if (hasChanges) saved.current = true;
    },
    leaveDialog,
  };
};
