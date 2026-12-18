import { useMutation, useQuery } from "@tanstack/react-query";
import React, { useState } from "react";
import toast from "react-hot-toast";

import { storeQueries } from "@/api/storeQueries";
import { triggerPlaybookById } from "@/api/trigger";
import { ApiError } from "@/api/utils";
import { useAuth } from "@/auth/AuthContext";
import { Permissions, STORED_RESOURCES_AVAILABLE } from "@/auth/permissions";
import { getExternalVariables, sourceLabel } from "@/cacaoResources";
import {
  Button,
  FieldError,
  Modal,
  Notice,
  QueryError,
  ReferenceStatusBadge,
  Spinner,
  STATUS_LABELS,
  Text,
  ThemeVariant,
  validateVariableValue,
  VariableInput,
} from "@/components";
import type { Execution, Playbook, PlaybookResolve, Variables } from "@/types";

import { Description } from "./RunPlaybookModal.styles";
import {
  VariableInputContainer,
  VariableLabel,
  VariableList,
  VariableName,
  VariableRow,
  VariableType,
} from "@/components/VariableList";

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
  const canReadMapping =
    STORED_RESOURCES_AVAILABLE && can(Permissions.MappingRead);
  const resolve = useQuery({
    ...storeQueries.resolve(playbook.id),
    enabled: !!playbook.id && isOpen && canReadMapping,
  });
  const checking = canReadMapping && resolve.isLoading;
  const resolveFailed = canReadMapping && resolve.isLoadingError;
  const resolution = STORED_RESOURCES_AVAILABLE ? resolve.data : undefined;
  const mapped = new Map((resolution?.variables ?? []).map((v) => [v.ref, v]));
  const externalVars = getExternalVariables(playbook);
  const statusKnown =
    !STORED_RESOURCES_AVAILABLE || !!resolution || externalVars.length === 0;
  const askedVars = externalVars.filter(([key]) => !mapped.has(key));
  // The trigger body may fill the external variables the mapping does not.
  const problems =
    resolution && !resolution.ready
      ? resolveProblems(resolution, new Set(askedVars.map(([key]) => key)))
      : [];
  const unreadyWithoutDetails =
    !!resolution &&
    !resolution.ready &&
    problems.length === 0 &&
    askedVars.length === 0;

  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(externalVars.map(([key, v]) => [key, v.value ?? ""])),
  );
  const errors = Object.fromEntries(
    askedVars.map(([key, variable]) => [
      key,
      validateVariableValue(variable.type, values[key] ?? ""),
    ]),
  );
  const invalid = Object.values(errors).some(Boolean);
  // SOARCA replaces the playbook value with whatever the run sends. An empty
  // number or boolean is never valid, so leaving it out keeps the default.
  const runVariables = (): Variables =>
    Object.fromEntries(
      askedVars
        .filter(
          ([key, variable]) => variable.type === "string" || !!values[key],
        )
        .map(([key, variable]) => [
          key,
          { type: variable.type, value: values[key] ?? "" },
        ]),
    );

  const mutation = useMutation({
    mutationFn: (variables: Variables | undefined) =>
      triggerPlaybookById(playbook.id, variables),
    onSuccess: (data: Execution) => {
      toast.success("Playbook started");
      onSuccess(data);
      onClose();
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
          <Notice
            variant={ThemeVariant.Error}
            message="This playbook isn't ready to run."
          >
            {(rejected ? resolveProblems(rejected) : problems).map(
              (problem) => (
                <Text key={problem}>{problem}</Text>
              ),
            )}
          </Notice>
        )}
        {mutation.error && !rejected && (
          <Notice
            variant={ThemeVariant.Error}
            message={mutation.error.message}
          />
        )}
        {resolveFailed && (
          <QueryError
            query={resolve}
            fallback="Could not check the playbook's stored resources."
          />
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
                        <>
                          <VariableInput
                            variableKey={key}
                            type={variable.type}
                            value={values[key] ?? ""}
                            disabled={mutation.isPending}
                            onChange={(name, value) =>
                              setValues((prev) => ({ ...prev, [name]: value }))
                            }
                          />
                          {errors[key] && (
                            <FieldError>{errors[key]}</FieldError>
                          )}
                        </>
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
              onClick={() => mutation.mutate(runVariables())}
              disabled={blocked || !statusKnown || invalid}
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
const rejection = (error: unknown) => {
  if (!(error instanceof ApiError) || error.status !== 422) return undefined;
  const body = error.responseBody as Partial<PlaybookResolve> | undefined;
  return typeof body?.ready === "boolean"
    ? (body as PlaybookResolve)
    : undefined;
};
