import { useQuery } from "@tanstack/react-query";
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
import { formatErrorForToast } from "@/api/utils";
import { useAuth } from "@/auth/AuthContext";
import { RequirePermission } from "@/auth/AuthGate";
import { Permissions } from "@/auth/permissions";
import {
  Button,
  CardBody,
  CardContainer,
  CardHeader,
  CardTitle,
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
import { Playbook } from "@/types";
import { PATHS } from "@/utils";

import { usePlaybookActions } from "../usePlaybookActions";
import { generatePlaybookFilename } from "../utils";
import { useSavePlaybook } from "../workspace/useSavePlaybook";
import { DetailPage } from "../workspace/Workspace.styles";

// It pulls in React Flow, so it loads after the playbook.
const PlaybookWorkspace = lazy(() =>
  import("../workspace/PlaybookWorkspace").then((m) => ({
    default: m.PlaybookWorkspace,
  })),
);

const loading = <Spinner $size={ThemeSize.Medium} />;

/** Navigation state that opens the detail page in edit mode. */
export type PlaybookDetailState = { editing?: boolean };

export const PlaybookDetailPage: React.FC = () => {
  const navigate = useNavigate();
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

  const playbook: Playbook | undefined = query.data;
  const { openRun, openDelete, running, deleting, dialogs } =
    usePlaybookActions(playbook, {
      onDeleted: () => {
        flushSync(() => setDeleted(true));
        navigate(PATHS.PLAYBOOKS.BASE);
      },
    });

  if (query.isLoading) return loading;
  if (deleted) return null;

  if (query.isLoadingError || !playbook) {
    return (
      <DetailPage>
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
      </DetailPage>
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
          onClick={openDelete}
          disabled={deleting}
        >
          <Icon $icon={IconTrash} />
          Delete
        </Button>
      </RequirePermission>
      <RequirePermission permission={Permissions.PlaybookExecute}>
        <Button
          $variant={ThemeVariant.Success}
          $ghost
          onClick={openRun}
          disabled={running}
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
      {dialogs}
    </>
  );
};
