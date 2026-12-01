import { useMutation, useQuery } from "@tanstack/react-query";
import { IconDatabasePlus } from "@tabler/icons-react";
import { useId, useState } from "react";
import toast from "react-hot-toast";

import { getCacaoResource } from "@/api/store";
import { storeQueries } from "@/api/storeQueries";
import { ApiError, getErrorFromApiResponse } from "@/api/utils";
import { useAuth } from "@/auth/AuthContext";
import { Permissions } from "@/auth/permissions";
import {
  Button,
  FormGroup,
  FormLabel,
  IconButton,
  Modal,
  NotificationCard,
  QueryError,
  RequiredMark,
  SearchSelect,
  Text,
  ThemeSize,
  ThemeVariant,
} from "@/components";
import type { CacaoResourceKind } from "@/types";

import {
  addStoredToPlaybook,
  type StoredSelection,
} from "../model/storedResources";
import { usePanelForm } from "./panelForm";
import { useWorkspace } from "../../workspace/workspaceContext";

const Picker = ({
  kind,
  onClose,
}: {
  kind: CacaoResourceKind;
  onClose: () => void;
}) => {
  const { playbook } = usePanelForm();
  const workspace = useWorkspace();
  const id = useId();
  const [selected, setSelected] = useState<string>();
  const [error, setError] = useState("");
  const query = useQuery(storeQueries.cacaoResources(kind));
  const noun = kind === "target" ? "target" : "authentication";
  const mutation = useMutation({
    mutationFn: async (): Promise<StoredSelection> => {
      if (!selected) throw new Error(`Select a stored ${noun}.`);
      if (kind === "authentication-info")
        return { kind, resource: await getCacaoResource(kind, selected) };
      const resource = await getCacaoResource("target", selected);
      const authId = resource.object.authentication_info;
      if (!authId) return { kind, resource };
      const authentication = await getCacaoResource(
        "authentication-info",
        authId,
      ).catch((error: unknown) => {
        if (
          error instanceof ApiError &&
          error.status === 404 &&
          playbook.authentication_info_definitions?.[authId]
        )
          return undefined;
        throw error;
      });
      return { kind, resource, authentication };
    },
    onSuccess: (selection) => {
      const checked = addStoredToPlaybook(playbook, selection);
      if (!checked.ok) return setError(checked.error);
      workspace.change({
        playbook: (current) => {
          const result = addStoredToPlaybook(current, selection);
          if (!result.ok) {
            toast.error(result.error);
            return current;
          }
          return result.playbook;
        },
      });
      onClose();
    },
    onError: (cause: Error) =>
      setError(
        getErrorFromApiResponse(cause).message ||
          "Could not load the stored resource.",
      ),
  });
  const close = () => !mutation.isPending && onClose();
  return (
    <Modal $isOpen $onClose={close} aria-label={`Add stored ${noun}`}>
      <Modal.Header>
        <Modal.Title>Add stored {noun}</Modal.Title>
        <Modal.CloseButton onClick={close} disabled={mutation.isPending} />
      </Modal.Header>
      <Modal.Body>
        <FormGroup>
          <FormLabel htmlFor={id}>
            Stored {noun}
            <RequiredMark />
          </FormLabel>
          <SearchSelect
            inputId={id}
            $size={ThemeSize.Small}
            $required
            $options={(query.data ?? []).map((item) => ({
              value: item.object.id,
              label: `${item.object.name || item.object.id} (${item.object.type})`,
            }))}
            $value={selected}
            $onChange={(value) => {
              setSelected(value);
              setError("");
            }}
            $loading={query.isLoading}
            $disabled={query.isError || mutation.isPending}
            $placeholder={`Select ${noun}`}
            $emptyMessage={`No stored ${noun} found`}
          />
        </FormGroup>
        <Text>
          The playbook keeps a copy. SOARCA uses the stored object and its
          mappings when it runs.
        </Text>
        {query.isError && (
          <NotificationCard $variant={ThemeVariant.Error}>
            <QueryError query={query} fallback={`Could not load ${noun}.`} />
          </NotificationCard>
        )}
        {error && (
          <NotificationCard $variant={ThemeVariant.Error}>
            <Text>{error}</Text>
          </NotificationCard>
        )}
      </Modal.Body>
      <Modal.Footer>
        <Button
          $variant={ThemeVariant.Primary}
          $ghost
          onClick={close}
          disabled={mutation.isPending}
        >
          Cancel
        </Button>
        <Button
          $variant={ThemeVariant.Primary}
          onClick={() => mutation.mutate()}
          disabled={!selected || mutation.isPending || query.isError}
        >
          Add
        </Button>
      </Modal.Footer>
    </Modal>
  );
};

export const StoredResourceButton = ({ kind }: { kind: CacaoResourceKind }) => {
  const { can } = useAuth();
  const [open, setOpen] = useState(false);
  const permission =
    kind === "target"
      ? Permissions.TargetRead
      : Permissions.AuthenticationInfoRead;
  if (!can(permission)) return null;
  const noun = kind === "target" ? "target" : "authentication";
  return (
    <>
      <IconButton
        $icon={IconDatabasePlus}
        $label={`Add stored ${noun}`}
        onClick={() => setOpen(true)}
      />
      {open && <Picker kind={kind} onClose={() => setOpen(false)} />}
    </>
  );
};
