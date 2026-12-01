import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { IconArrowLeft } from "@tabler/icons-react";
import React, { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useNavigate, useParams } from "react-router";

import { playbookQueries } from "@/api/playbookQueries";
import { updatePlaybook } from "@/api/playbooks";
import { storeQueries } from "@/api/storeQueries";
import { formatErrorForToast } from "@/api/utils";
import {
  Button,
  CardBody,
  CardContainer,
  CardHeader,
  CardTitle,
  FormGroup,
  FormLabel,
  Icon,
  Link,
  QueryError,
  RequiredMark,
  Spacer,
  Spinner,
  Text,
  ThemeSize,
  ThemeVariant,
} from "@/components";
import CodeEditor from "@/components/CodeEditor";
import { Playbook } from "@/types";
import { PATHS } from "@/utils";

import { ActionButtons, ErrorMessage } from "./shared.styles";
import { validatePlaybookJson } from "./utils";
import { useUnsavedChanges } from "./workspace/useUnsavedChanges";

export const PlaybookJsonEditPage: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { playbookId = "" } = useParams();
  const detailPath = PATHS.PLAYBOOKS.DETAIL.replace(":playbookId", playbookId);
  const [draft, setDraft] = useState<{ id: string; content: string } | null>(
    null,
  );
  const [draftError, setDraftError] = useState<{
    id: string;
    message: string;
  } | null>(null);

  const query = useQuery(playbookQueries.detail(playbookId));
  const playbook = query.data;

  const initialJsonContent = useMemo(
    () => (playbook ? JSON.stringify(playbook, null, 2) : ""),
    [playbook],
  );
  const currentContent =
    draft?.id === playbookId ? draft.content : initialJsonContent;
  const error = draftError?.id === playbookId ? draftError.message : "";
  const hasChanges = currentContent.trim() !== initialJsonContent.trim();
  const { markSaved, leaveDialog } = useUnsavedChanges(hasChanges);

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
      markSaved();
      navigate(detailPath);
    },
    onError: (err: Error) => {
      setDraftError({
        id: playbookId,
        message: err.message || "Failed to update playbook",
      });
      toast.error(formatErrorForToast(err, "Failed to update playbook"));
    },
  });

  const handleChange = (value: string) => {
    setDraft({ id: playbookId, content: value });
    const validation = validatePlaybookJson(value);
    setDraftError({
      id: playbookId,
      message: validation.valid ? "" : validation.error || "Invalid JSON",
    });
  };

  const handleSubmit = () => {
    const validation = validatePlaybookJson(currentContent);
    if (!validation.valid || !validation.data) {
      setDraftError({
        id: playbookId,
        message: validation.error || "Invalid JSON",
      });
      return;
    }
    setDraftError(null);
    updateMutation.mutate({ ...validation.data, id: playbookId });
  };

  const canSubmit = hasChanges && !error && !updateMutation.isPending;

  return (
    <Spacer $direction="vertical" $gap="lg" $align="start">
      <Link $to={detailPath}>
        <Icon $icon={IconArrowLeft} />
        Back to playbook
      </Link>

      <CardContainer>
        <CardHeader>
          <CardTitle>Edit playbook JSON: {playbook?.name ?? "..."}</CardTitle>
        </CardHeader>
        <CardBody>
          {query.isLoading ? (
            <Spinner $size={ThemeSize.Medium} />
          ) : query.isLoadingError ? (
            <QueryError query={query} fallback="Could not load playbook" />
          ) : !playbook ? (
            <Text>Playbook not found</Text>
          ) : (
            <>
              <FormGroup>
                <FormLabel htmlFor="playbook-json">
                  Playbook JSON
                  <RequiredMark />
                </FormLabel>
                <CodeEditor
                  $inputId="playbook-json"
                  $required
                  $value={currentContent}
                  $onChange={handleChange}
                  placeholder="Edit your CACAO playbook JSON here..."
                  disabled={updateMutation.isPending}
                  $hasError={!!error}
                  $minHeight="500px"
                />
              </FormGroup>
              {error && <ErrorMessage>{error}</ErrorMessage>}
              <ActionButtons>
                <Button
                  $variant={ThemeVariant.Primary}
                  $ghost
                  onClick={() => navigate(detailPath)}
                  disabled={updateMutation.isPending}
                >
                  Cancel
                </Button>
                <Button
                  $variant={ThemeVariant.Success}
                  onClick={handleSubmit}
                  disabled={!canSubmit}
                >
                  Save
                </Button>
              </ActionButtons>
            </>
          )}
        </CardBody>
      </CardContainer>
      {leaveDialog}
    </Spacer>
  );
};
