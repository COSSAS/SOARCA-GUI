import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  IconArrowLeft,
  IconBraces,
  IconFileCode,
  IconPlayerPlay,
  IconTrash,
} from "@tabler/icons-react";
import React, { lazy, Suspense, useState } from "react";

import toast from "react-hot-toast";
import { flushSync } from "react-dom";
import { useLocation, useNavigate, useParams } from "react-router";

import { playbookQueries } from "@/api/playbookQueries";
import { deletePlaybook } from "@/api/playbooks";
import { storeQueries } from "@/api/storeQueries";
import { triggerPlaybookById } from "@/api/trigger";
import { formatErrorForToast } from "@/api/utils";
import { useAuth } from "@/auth/AuthContext";
import { RequirePermission } from "@/auth/AuthGate";
import { Permissions } from "@/auth/permissions";
import { getExternalVariables } from "@/cacaoResources";
import {
  Button,
  CardBody,
  CardContainer,
  CardHeader,
  CardTitle,
  CenteredCardContent,
  ConfirmDialog,
  ExportButton,
  Icon,
  Link,
  QueryError,
  Spacer,
  Spinner,
  Text,
  ThemeSize,
  ThemeVariant,
} from "@/components";
import { Execution, Playbook } from "@/types";
import { PATHS } from "@/utils";

import { generatePlaybookFilename } from "../utils";
import { useSavePlaybook } from "../workspace/useSavePlaybook";
import { RunPlaybookModal } from "./RunPlaybookModal";

// It pulls in React Flow, so it loads after the playbook.
const PlaybookWorkspace = lazy(() =>
  import("../workspace/PlaybookWorkspace").then((m) => ({
    default: m.PlaybookWorkspace,
  })),
);

const loading = (
  <CenteredCardContent>
    <Spinner $size={ThemeSize.Medium} />
  </CenteredCardContent>
);

/** Navigation state that opens the detail page in edit mode. */
export type PlaybookDetailState = { editing?: boolean };

export const PlaybookDetailPage: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const location = useLocation();
  const { playbookId = "" } = useParams();

  const { can } = useAuth();
  const query = useQuery(playbookQueries.detail(playbookId));

  const canWrite = can(Permissions.PlaybookWrite);
  const openInEditMode =
    !!(location.state as PlaybookDetailState | null)?.editing && canWrite;
  const save = useSavePlaybook(playbookId);
  // Set before leaving, so the workspace unmounts and its unsaved-changes prompt stays quiet.
  const [deleted, setDeleted] = useState(false);

  const [openRunConfirm, setOpenRunConfirm] = useState(false);
  const [openRunModal, setOpenRunModal] = useState(false);
  const [openDeleteConfirm, setOpenDeleteConfirm] = useState(false);

  const navigateToExecution = (data: Execution) => {
    if (data?.execution_id) {
      navigate(
        PATHS.MONITORING.DETAIL.replace(":executionId", data.execution_id),
      );
    } else {
      navigate(PATHS.MONITORING.BASE);
    }
  };

  const mutation = useMutation({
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
      flushSync(() => setDeleted(true));

      navigate(PATHS.PLAYBOOKS.BASE);
      queryClient.removeQueries({
        queryKey: playbookQueries.detail(playbookId).queryKey,
        exact: true,
      });
      queryClient.removeQueries({
        queryKey: storeQueries.mapping(playbookId).queryKey,
        exact: true,
      });
      queryClient.removeQueries({
        queryKey: storeQueries.resolve(playbookId).queryKey,
        exact: true,
      });
      queryClient.invalidateQueries({
        queryKey: playbookQueries.list().queryKey,
      });
    },
    onError: (err: Error) => {
      toast.error(formatErrorForToast(err, "Failed to delete playbook"));
    },
  });

  const playbook: Playbook | undefined = query.data;
  const hasExternalVars = getExternalVariables(playbook).length > 0;

  if (query.isLoading) return loading;
  if (deleted) return null;

  if (query.isLoadingError || !playbook) {
    return (
      <Spacer $direction="vertical" $gap="lg" $align="start">
        <Link $to={PATHS.PLAYBOOKS.BASE}>
          <Icon $icon={IconArrowLeft} />
          Back to playbooks
        </Link>
        <CardContainer>
          <CardHeader>
            <CardTitle>Playbook</CardTitle>
          </CardHeader>
          <CardBody>
            {query.isLoadingError ? (
              <QueryError query={query} fallback="Could not load playbook" />
            ) : (
              <Text>Playbook not found</Text>
            )}
          </CardBody>
        </CardContainer>
      </Spacer>
    );
  }

  const backLink = (
    <Link $to={PATHS.PLAYBOOKS.BASE} title="Back to playbooks">
      <Icon $icon={IconArrowLeft} />
    </Link>
  );
  const viewActions = (editButton: React.ReactNode) => (
    <>
      <RequirePermission permission={Permissions.PlaybookWrite}>
        <Button
          $variant={ThemeVariant.Primary}
          $ghost
          onClick={() =>
            navigate(
              PATHS.PLAYBOOKS.EDIT_JSON.replace(":playbookId", playbookId),
            )
          }
        >
          <Icon $icon={IconBraces} />
          Edit JSON
        </Button>
        {editButton}
        <Button
          $variant={ThemeVariant.Error}
          $ghost
          onClick={() => setOpenDeleteConfirm(true)}
          disabled={deleteMutation.isPending}
        >
          <Icon $icon={IconTrash} />
          Delete
        </Button>
      </RequirePermission>
      <RequirePermission permission={Permissions.PlaybookExecute}>
        <Button
          $variant={ThemeVariant.Success}
          $ghost
          onClick={() =>
            hasExternalVars ? setOpenRunModal(true) : setOpenRunConfirm(true)
          }
          disabled={mutation.isPending}
        >
          <Icon $icon={IconPlayerPlay} />
          Run
        </Button>
      </RequirePermission>
      <ExportButton
        $variant={ThemeVariant.Accent}
        $ghost
        $data={playbook}
        $fileName={generatePlaybookFilename(playbook)}
        $format="json"
        $onSuccess={() => toast.success("Playbook exported")}
        $onError={(err) =>
          toast.error(formatErrorForToast(err, "Failed to export playbook"))
        }
      >
        <Icon $icon={IconFileCode} />
        Export
      </ExportButton>
    </>
  );

  return (
    <>
      <Suspense fallback={loading}>
        <PlaybookWorkspace
          key={playbook.id}
          playbook={playbook}
          leading={backLink}
          actions={viewActions}
          canEdit={canWrite}
          initialEditing={openInEditMode}
          onSave={save}
          onDone={() => {
            // A reload should not reopen edit mode.
            if (location.state)
              navigate(location.pathname, { replace: true, state: null });
          }}
        />
      </Suspense>
      <ConfirmDialog
        $isOpen={openRunConfirm}
        $title="Run playbook"
        $description={`Run the playbook '${playbook.name}' now?`}
        $confirmLabel="Run"
        $cancelLabel="Cancel"
        $confirmVariant={ThemeVariant.Success}
        $isPending={mutation.isPending}
        $onCancel={() => setOpenRunConfirm(false)}
        $onConfirm={() => {
          setOpenRunConfirm(false);
          mutation.mutate();
        }}
      />
      {openRunModal && (
        <RunPlaybookModal
          playbook={playbook}
          isOpen={openRunModal}
          onClose={() => setOpenRunModal(false)}
          onSuccess={navigateToExecution}
        />
      )}
      <ConfirmDialog
        $isOpen={openDeleteConfirm}
        $title="Delete playbook"
        $description={`Delete the playbook '${playbook.name}'? This action cannot be undone.`}
        $confirmLabel="Delete"
        $cancelLabel="Cancel"
        $confirmVariant={ThemeVariant.Error}
        $isPending={deleteMutation.isPending}
        $onCancel={() => setOpenDeleteConfirm(false)}
        $onConfirm={() => {
          setOpenDeleteConfirm(false);
          deleteMutation.mutate();
        }}
      />
    </>
  );
};
