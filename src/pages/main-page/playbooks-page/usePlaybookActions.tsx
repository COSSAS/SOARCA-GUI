import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import toast from "react-hot-toast";
import { useNavigate } from "react-router";

import { playbookQueries } from "@/api/playbookQueries";
import { deletePlaybook } from "@/api/playbooks";
import { storeQueries } from "@/api/storeQueries";
import { triggerPlaybookById } from "@/api/trigger";
import { formatErrorForToast } from "@/api/utils";
import { STORED_RESOURCES_AVAILABLE } from "@/auth/permissions";
import { getExternalVariables } from "@/cacaoResources";
import { ConfirmDialog, ThemeVariant } from "@/components";
import type { Execution, Playbook } from "@/types";
import { PATHS } from "@/utils";

import { RunPlaybookModal } from "./playbook-detail-page/RunPlaybookModal";

/**
 * Shared run, delete, and modal/confirmation state for a playbook in both the
 * card actions menu and the detail page.
 */
export const usePlaybookActions = (
  playbook: Playbook | undefined,
  options?: { onDeleted?: () => void },
) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [dialog, setDialog] = useState<"run" | "modal" | "delete" | null>(null);

  const playbookId = playbook?.id ?? "";
  // Targets and authentication only need the modal to check their stored
  // sources, which the GUI cannot do while stored resources are off.
  const needsRunModal =
    !!playbook &&
    (getExternalVariables(playbook).length > 0 ||
      (STORED_RESOURCES_AVAILABLE &&
        (Object.keys(playbook.target_definitions ?? {}).length > 0 ||
          Object.keys(playbook.authentication_info_definitions ?? {}).length >
            0)));

  const navigateToExecution = (data: Execution) => {
    navigate(
      data?.execution_id
        ? PATHS.MONITORING.DETAIL.replace(":executionId", data.execution_id)
        : PATHS.MONITORING.BASE,
    );
  };

  const runMutation = useMutation({
    mutationFn: () => triggerPlaybookById(playbookId),
    onSuccess: (data: Execution) => {
      toast.success("Playbook started");
      navigateToExecution(data);
    },
    onError: (err: Error) => {
      toast.error(formatErrorForToast(err, "Failed to trigger playbook"));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => deletePlaybook(playbookId),
    onSuccess: () => {
      toast.success("Playbook deleted");
      options?.onDeleted?.();
      for (const query of [
        playbookQueries.detail(playbookId),
        storeQueries.mapping(playbookId),
        storeQueries.resolve(playbookId),
      ]) {
        queryClient.removeQueries({ queryKey: query.queryKey, exact: true });
      }
      return queryClient.invalidateQueries({
        queryKey: playbookQueries.list().queryKey,
      });
    },
    onError: (err: Error) => {
      toast.error(formatErrorForToast(err, "Failed to delete playbook"));
    },
  });

  const dialogs = playbook ? (
    <>
      <ConfirmDialog
        $isOpen={dialog === "run"}
        $title="Run playbook"
        $description={`Run the playbook '${playbook.name}' now?`}
        $confirmLabel="Run"
        $cancelLabel="Cancel"
        $confirmVariant={ThemeVariant.Success}
        $isPending={runMutation.isPending}
        $onCancel={() => setDialog(null)}
        $onConfirm={() =>
          runMutation.mutate(undefined, { onSettled: () => setDialog(null) })
        }
      />

      {dialog === "modal" && (
        <RunPlaybookModal
          key={playbook.id}
          playbook={playbook}
          isOpen
          onClose={() => setDialog(null)}
          onSuccess={navigateToExecution}
        />
      )}

      <ConfirmDialog
        $isOpen={dialog === "delete"}
        $title="Delete playbook"
        $description={`Delete the playbook '${playbook.name}'? This action cannot be undone.`}
        $confirmLabel="Delete"
        $cancelLabel="Cancel"
        $confirmVariant={ThemeVariant.Error}
        $isPending={deleteMutation.isPending}
        $onCancel={() => setDialog(null)}
        $onConfirm={() =>
          deleteMutation.mutate(undefined, { onSettled: () => setDialog(null) })
        }
      />
    </>
  ) : null;

  return {
    openRun: () => setDialog(needsRunModal ? "modal" : "run"),
    openDelete: () => setDialog("delete"),
    running: runMutation.isPending,
    deleting: deleteMutation.isPending,
    dialogs,
  };
};
