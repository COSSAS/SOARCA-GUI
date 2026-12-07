import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { useNavigate, useParams } from "react-router";

import { playbookQueries } from "@/api/playbookQueries";
import { updatePlaybook } from "@/api/playbooks";
import { storeQueries } from "@/api/storeQueries";
import { formatErrorForToast } from "@/api/utils";
import {
  CenteredCardContent,
  QueryError,
  Spinner,
  Text,
  ThemeSize,
} from "@/components";
import type { Playbook } from "@/types";
import { PATHS } from "@/utils";

import { getSpec } from "../model/specs";
import { UnsupportedSpec } from "./UnsupportedSpec";
import { VisualEditor } from "./VisualEditor";
import { EditorFallback } from "./VisualEditor.styles";

export const PlaybookVisualEditPage: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { playbookId = "" } = useParams();
  const detailPath = PATHS.PLAYBOOKS.DETAIL.replace(":playbookId", playbookId);

  const query = useQuery({
    ...playbookQueries.detail(playbookId),
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const playbook = query.data;

  const updateMutation = useMutation({
    mutationFn: (data: Playbook) => updatePlaybook(playbookId, data),
    onSuccess: () => {
      toast.success("Playbook updated successfully!");
      queryClient.invalidateQueries({
        queryKey: playbookQueries.detail(playbookId).queryKey,
      });
      queryClient.invalidateQueries({
        queryKey: playbookQueries.list().queryKey,
      });
      queryClient.invalidateQueries({
        queryKey: storeQueries.mapping(playbookId).queryKey,
      });
      queryClient.invalidateQueries({
        queryKey: storeQueries.resolve(playbookId).queryKey,
      });
    },
    onError: (err: Error) =>
      toast.error(formatErrorForToast(err, "Failed to update playbook")),
  });

  const save = (data: Playbook, onSaved: () => void) =>
    updateMutation.mutate(data, {
      onSuccess: () => {
        onSaved();
        navigate(detailPath);
      },
    });

  if (query.isLoading)
    return (
      <CenteredCardContent>
        <Spinner $size={ThemeSize.Medium} />
      </CenteredCardContent>
    );

  if (query.isLoadingError)
    return (
      <EditorFallback>
        <QueryError query={query} fallback="Could not load playbook" />
      </EditorFallback>
    );

  if (!playbook)
    return (
      <EditorFallback>
        <Text>Playbook not found</Text>
      </EditorFallback>
    );

  const spec = getSpec(playbook.spec_version);
  if (!spec)
    return (
      <EditorFallback>
        <UnsupportedSpec version={playbook.spec_version} />
      </EditorFallback>
    );

  return (
    <VisualEditor
      key={playbook.id}
      title={`Edit playbook: ${playbook.name}`}
      saveLabel="Save"
      initial={playbook}
      spec={spec}
      isSaving={updateMutation.isPending}
      onSave={save}
      onCancel={() => navigate(detailPath)}
    />
  );
};
