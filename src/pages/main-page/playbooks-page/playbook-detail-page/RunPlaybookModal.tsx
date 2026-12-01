import { useMutation, useQuery } from "@tanstack/react-query";
import React, { useState } from "react";
import toast from "react-hot-toast";

import { storeQueries } from "@/api/storeQueries";
import { triggerPlaybookById } from "@/api/trigger";
import { ApiError, formatErrorForToast } from "@/api/utils";
import { useAuth } from "@/auth/AuthContext";
import { Permissions } from "@/auth/permissions";
import { getExternalVariables, sourceLabel } from "@/cacaoResources";
import {
  Button,
  Modal,
  NotificationCard,
  QueryError,
  ReferenceStatusBadge,
  Spinner,
  STATUS_LABELS,
  Text,
  ThemeVariant,
  VariableInput,
} from "@/components";
import type { Execution, Playbook, PlaybookResolve, Variables } from "@/types";

import {
  Description,
  VariableInputContainer,
  VariableLabel,
  VariableList,
  VariableName,
  VariableRow,
  VariableType,
} from "./RunPlaybookModal.styles";

const formatStatus = (status: string) =>
  (STATUS_LABELS as Record<string, string>)[status] ?? status;

/** What keeps the playbook from running, except references in `fillable`. */
const resolveProblems = (resolve: PlaybookResolve, fillable = new Set()) => {
  const unfilled = (resolve.unmapped ?? []).filter((ref) => !fillable.has(ref));
  return [
    ...(resolve.variables ?? [])
      .filter((variable) => variable.status !== "ok")
      .map((variable) => `${variable.ref}: ${formatStatus(variable.status)}`),
    ...[
      ...(resolve.authentication_info ?? []),
      ...(resolve.targets ?? []),
    ].flatMap((object) => [
      ...(object.status === "ok"
        ? []
        : [`${object.name || object.ref}: ${formatStatus(object.status)}`]),
      ...(object.fields ?? [])
        .filter((field) => field.status !== "ok")
        .map(
          (field) =>
            `${object.name || object.ref} ${field.field}: ${formatStatus(field.status)}`,
        ),
    ]),
    ...(unfilled.length ? [`Nothing fills: ${unfilled.join(", ")}`] : []),
  ];
};

interface RunPlaybookModalProps {
  playbook: Playbook;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (execution: Execution) => void;
}

export const RunPlaybookModal: React.FC<RunPlaybookModalProps> = ({
  playbook,
  isOpen,
  onClose,
  onSuccess,
}) => {
  const { can } = useAuth();
  // Without mapping:read the GUI cannot tell which external variables have a
  // stored source, and SOARCA rejects a run that sends a mapped one.
  const canReadMapping = can(Permissions.MappingRead);
  const resolve = useQuery({
    ...storeQueries.resolve(playbook.id),
    enabled: isOpen && canReadMapping,
  });
  const checking = canReadMapping && resolve.isLoading;
  const resolveFailed = canReadMapping && resolve.isLoadingError;
  const mapped = new Map(
    (resolve.data?.variables ?? []).map((v) => [v.ref, v]),
  );
  const externalVars = getExternalVariables(playbook);
  const statusKnown = !!resolve.data || externalVars.length === 0;
  const askedVars = externalVars.filter(([key]) => !mapped.has(key));
  // The trigger body may fill the external variables the mapping does not.
  const problems =
    resolve.data && !resolve.data.ready
      ? resolveProblems(resolve.data, new Set(askedVars.map(([key]) => key)))
      : [];
  const unreadyWithoutDetails =
    !!resolve.data &&
    !resolve.data.ready &&
    problems.length === 0 &&
    askedVars.length === 0;

  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(externalVars.map(([key, v]) => [key, v.value ?? ""])),
  );

  const mutation = useMutation({
    mutationFn: (variables: Variables | undefined) =>
      triggerPlaybookById(playbook.id, variables),
    onSuccess: (data: Execution) => {
      toast.success("Playbook started");
      onSuccess(data);
      onClose();
    },
    onError: (err: Error) => {
      if (!rejection(err))
        toast.error(formatErrorForToast(err, "Failed to trigger playbook"));
    },
  });
  const rejected = rejection(mutation.error);
  const close = () => !mutation.isPending && onClose();
  const blocked =
    mutation.isPending ||
    checking ||
    problems.length > 0 ||
    unreadyWithoutDetails;

  return (
    <Modal $isOpen={isOpen} $onClose={close} aria-label="Run playbook">
      <Modal.Header>
        <Modal.Title>Run playbook</Modal.Title>
        <Modal.CloseButton onClick={close} disabled={mutation.isPending} />
      </Modal.Header>
      <Modal.Body>
        {(rejected || problems.length > 0 || unreadyWithoutDetails) && (
          <NotificationCard $variant={ThemeVariant.Error} role="alert">
            <Text>
              {rejected
                ? "SOARCA rejected this run because the playbook is not ready."
                : "SOARCA reports that this playbook is not ready to run."}
            </Text>
            {(rejected ? resolveProblems(rejected) : problems).map(
              (problem) => (
                <Text key={problem}>{problem}</Text>
              ),
            )}
          </NotificationCard>
        )}
        {resolveFailed && (
          <NotificationCard $variant={ThemeVariant.Error}>
            <QueryError
              query={resolve}
              fallback="Could not check the playbook's stored resources."
            />
          </NotificationCard>
        )}
        {checking ? (
          <Spinner />
        ) : (
          <>
            <Description>
              {!statusKnown
                ? canReadMapping
                  ? "Stored resource mapping status is unavailable. You can run without variables."
                  : "You do not have permission to read resource mappings, so you can only run without variables."
                : externalVars.length === 0
                  ? "This playbook has no external variables."
                  : askedVars.length > 0
                    ? "This playbook accepts external variables. Provide values below or run without setting any."
                    : "All external variables of this playbook come from stored secrets and variables."}
            </Description>
            <VariableList>
              {externalVars.map(([key, variable]) => {
                const source = mapped.get(key);
                return (
                  <VariableRow key={key}>
                    <VariableLabel>
                      <VariableName>{variable.name ?? key}</VariableName>
                      <VariableType>{variable.type}</VariableType>
                    </VariableLabel>
                    <VariableInputContainer>
                      {source ? (
                        <ReferenceStatusBadge status={source.status}>
                          From {sourceLabel(source.source)}
                          {source.status !== "ok" &&
                            `: ${STATUS_LABELS[source.status]}`}
                        </ReferenceStatusBadge>
                      ) : statusKnown ? (
                        <VariableInput
                          variableKey={key}
                          type={variable.type}
                          value={values[key] ?? ""}
                          disabled={mutation.isPending}
                          onChange={(name, value) =>
                            setValues((prev) => ({ ...prev, [name]: value }))
                          }
                        />
                      ) : (
                        <Text>Mapping status hidden</Text>
                      )}
                    </VariableInputContainer>
                  </VariableRow>
                );
              })}
            </VariableList>
          </>
        )}
      </Modal.Body>
      <Modal.Footer>
        {!checking && statusKnown && askedVars.length === 0 ? (
          <Button
            $variant={ThemeVariant.Success}
            onClick={() => mutation.mutate(undefined)}
            disabled={blocked}
          >
            Run playbook
          </Button>
        ) : (
          <>
            <Button
              $variant={ThemeVariant.Primary}
              $ghost
              onClick={() => mutation.mutate(undefined)}
              disabled={blocked}
            >
              Run without variables
            </Button>
            <Button
              $variant={ThemeVariant.Success}
              onClick={() =>
                mutation.mutate(
                  Object.fromEntries(
                    askedVars.map(([key, variable]) => [
                      key,
                      { type: variable.type, value: values[key] ?? "" },
                    ]),
                  ),
                )
              }
              disabled={blocked || !statusKnown}
            >
              Run with variables
            </Button>
          </>
        )}
      </Modal.Footer>
    </Modal>
  );
};

/** The resolve body SOARCA sends with a 422 when the playbook is not ready. */
const rejection = (error: unknown) =>
  error instanceof ApiError &&
  error.status === 422 &&
  typeof error.responseBody === "object" &&
  error.responseBody !== null &&
  "ready" in error.responseBody
    ? (error.responseBody as PlaybookResolve)
    : undefined;
