import {
  QueryObserverResult,
  useMutation,
  UseMutationResult,
  useQuery,
  useQueryClient,
  UseQueryResult,
} from "@tanstack/react-query";
import React, { useState } from "react";
import toast from "react-hot-toast";

import { postStepActionResult } from "@/api/manual";
import { manualQueries } from "@/api/manualQueries";
import { reporterQueries } from "@/api/reporterQueries";
import { formatErrorForToast } from "@/api/utils";
import {
  Button,
  FieldError,
  Modal,
  QueryError,
  Spinner,
  ThemeVariant,
  validateVariableValue,
  VariableInput,
} from "@/components";
import {
  Execution,
  InteractionCommandData,
  ManualOutArgsUpdatePayload,
  ManualResponseStatus,
  PlaybookExecutionReport,
  StepExecutionReport,
  Variables,
} from "@/types";
import { decodeBase64 } from "@/utils";
import {
  CommandText,
  InfoIcon,
  InfoIconWrapper,
  Section,
  SectionTitle,
  StepDescription,
  StepName,
  StepSummary,
} from "./ManualActionModal.styles";
import {
  VariableInputContainer,
  VariableLabel,
  VariableList,
  VariableName,
  VariableRow,
  VariableType,
} from "@/components/VariableList";

interface ManualActionModalProps {
  activeStep: StepExecutionReport | null;
  playbookId?: string;
  executionId?: string;
  onClose: () => void;
  onSuccess?: () => Promise<
    QueryObserverResult<PlaybookExecutionReport, unknown>
  >;
}

const enum ActionType {
  CONFIRM = "confirm",
  REJECT = "reject",
}

export const ManualActionModal: React.FC<ManualActionModalProps> = ({
  activeStep,
  playbookId,
  executionId,
  onClose,
  onSuccess,
}) => {
  const queryClient = useQueryClient();
  const [variableValues, setVariableValues] = useState<Record<string, string>>(
    {},
  );

  const manualQuery = useQuery(
    manualQueries.step(executionId, activeStep?.step_id),
  );
  const outArgs = manualQuery.data?.out_args ?? {};
  const valueOf = (key: string) =>
    variableValues[key] ?? outArgs[key]?.value ?? "";
  const errors = Object.fromEntries(
    Object.entries(outArgs).map(([key, variable]) => [
      key,
      validateVariableValue(variable?.type || "string", valueOf(key)),
    ]),
  );
  // Without the expected inputs the answer could miss values SOARCA needs.
  const canAnswer = manualQuery.isSuccess;
  const canConfirm =
    canAnswer && Object.values(errors).every((error) => !error);

  const mutation = useMutation({
    mutationFn: (payload: ManualOutArgsUpdatePayload) =>
      postStepActionResult(payload),
    onSuccess: (_, payload) => {
      toast.success("Action submitted");
      queryClient.removeQueries({
        queryKey: manualQueries.step(payload.execution_id, payload.step_id)
          .queryKey,
      });
      void queryClient.invalidateQueries({
        queryKey: reporterQueries.list().queryKey,
      });
      if (onSuccess) {
        onSuccess();
      }
      onClose();
    },
    onError: (err: Error) => {
      toast.error(
        formatErrorForToast(err, "Failed to submit action. Please try again."),
      );
    },
  });

  const handleValueChange = (key: string, value: string) => {
    setVariableValues((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = (action: ActionType) => {
    const confirm = action === ActionType.CONFIRM;
    if (!activeStep || !playbookId || !executionId) return;
    if (!(confirm ? canConfirm : canAnswer)) return;

    const response_out_args: Variables = {};

    // SOARCA stores the returned values on a reject as well, so a reject
    // returns the values it sent instead of what was typed.
    Object.entries(outArgs).forEach(([key, variable]) => {
      response_out_args[key] = {
        ...variable,
        name: variable?.name || key,
        type: variable?.type || "string",
        value: confirm ? valueOf(key) : (variable?.value ?? ""),
      };
    });

    const responseStatus: ManualResponseStatus = confirm
      ? "success"
      : "failure";

    const payload: ManualOutArgsUpdatePayload = {
      execution_id: executionId,
      playbook_id: playbookId,
      step_id: activeStep.step_id,
      type: "manual-command-info",
      response_status: responseStatus,
      response_out_args,
    };

    mutation.mutate(payload);
  };

  return (
    <Modal
      $isOpen={!!activeStep}
      $onClose={() => (!mutation.isPending ? onClose() : null)}
      aria-label="Manual action required"
    >
      <Modal.Header>
        <Modal.Title>Manual action required</Modal.Title>
        <Modal.CloseButton
          onClick={() => (!mutation.isPending ? onClose() : null)}
          disabled={mutation.isPending}
        />
      </Modal.Header>
      <Modal.Body>
        <ModalContent
          activeStep={activeStep}
          manualQuery={manualQuery}
          outArgs={outArgs}
          errors={errors}
          mutation={mutation}
          valueOf={valueOf}
          onValueChange={handleValueChange}
        />
      </Modal.Body>
      <Modal.Footer>
        <Button
          $variant={ThemeVariant.Primary}
          $ghost
          title="Close the modal without taking any action"
          onClick={() => (!mutation.isPending ? onClose() : null)}
          disabled={mutation.isPending}
        >
          Cancel
        </Button>
        <Button
          $variant={ThemeVariant.Error}
          title="Reject the action and notify the playbook"
          onClick={() => handleSubmit(ActionType.REJECT)}
          disabled={mutation.isPending || !canAnswer}
        >
          Reject
        </Button>
        <Button
          $variant={ThemeVariant.Success}
          title="Confirm the action and submit the variables, if requested"
          onClick={() => handleSubmit(ActionType.CONFIRM)}
          disabled={mutation.isPending || !canConfirm}
        >
          Confirm
        </Button>
      </Modal.Footer>
    </Modal>
  );
};

interface ModalContentProps {
  activeStep: StepExecutionReport | null;
  manualQuery: UseQueryResult<InteractionCommandData>;
  outArgs: Variables;
  errors: Record<string, string | undefined>;
  mutation: UseMutationResult<
    Execution,
    Error,
    ManualOutArgsUpdatePayload,
    unknown
  >;
  valueOf: (key: string) => string;
  onValueChange: (key: string, value: string) => void;
}

const ModalContent: React.FC<ModalContentProps> = ({
  activeStep,
  manualQuery,
  outArgs,
  errors,
  mutation,
  valueOf,
  onValueChange,
}) => {
  const outArgEntries = Object.entries(outArgs);
  const commandTexts =
    activeStep?.commands_b64?.map((cmd) => decodeBase64(cmd) ?? cmd) || [];

  return (
    <>
      <StepSummary>
        <StepName>{activeStep?.name || "Unnamed step"}</StepName>
        {activeStep?.description && (
          <StepDescription>{activeStep.description}</StepDescription>
        )}
      </StepSummary>

      {commandTexts.length > 0 && (
        <Section>
          <SectionTitle>Action to perform</SectionTitle>
          {commandTexts.map((cmdText, idx) => (
            <CommandText key={idx}>{cmdText}</CommandText>
          ))}
        </Section>
      )}

      {manualQuery.isError ? (
        <Section>
          <QueryError
            query={manualQuery}
            fallback="Could not load the inputs this action needs."
          />
        </Section>
      ) : !manualQuery.isSuccess ? (
        <Section>
          <Spinner />
        </Section>
      ) : outArgEntries.length > 0 ? (
        <Section>
          <SectionTitle>Variables</SectionTitle>
          <VariableList>
            {outArgEntries.map(([key, variable]) => {
              const varType = variable?.type || "string";
              const value = valueOf(key);

              return (
                <VariableRow key={key}>
                  <VariableLabel>
                    <VariableName>{variable?.name || key}</VariableName>
                    <VariableType>({varType})</VariableType>
                    {variable?.description && (
                      <InfoIconWrapper title={variable.description}>
                        <InfoIcon />
                      </InfoIconWrapper>
                    )}
                  </VariableLabel>
                  <VariableInputContainer>
                    <VariableInput
                      variableKey={key}
                      type={varType}
                      value={value}
                      disabled={mutation.isPending}
                      onChange={onValueChange}
                    />
                    {errors[key] && <FieldError>{errors[key]}</FieldError>}
                  </VariableInputContainer>
                </VariableRow>
              );
            })}
          </VariableList>
        </Section>
      ) : (
        <Section>
          <SectionTitle>No variables available</SectionTitle>
          <p>This action does not require any variable inputs.</p>
        </Section>
      )}
    </>
  );
};
