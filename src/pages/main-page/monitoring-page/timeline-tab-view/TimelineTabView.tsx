import {
  IconExclamationCircle,
  IconCheck,
  IconHandStop,
  IconX,
} from "@tabler/icons-react";
import React, { useState } from "react";

import { useAuth } from "@/auth/AuthContext";
import { Permissions } from "@/auth/permissions";
import {
  Icon,
  NotificationCard,
  Spacer,
  Spinner,
  ThemeSize,
  ThemeVariant,
} from "@/components";
import { StepExecutionStatus } from "@/enums";
import {
  getBadgeVariantFromStepStatus,
  getStepStatusFromSoarcaStatus,
  getUserCompletedActionCardProperties,
  UserActionResponse,
} from "@/pages/main-page/monitoring-page/utils";
import { PlaybookExecutionReport, StepExecutionReport } from "@/types";
import {
  computeDurationMs,
  formatDateTime,
  formatDuration,
  parseDate,
  sortByNumber,
} from "@/utils";
import { QueryObserverResult } from "@tanstack/react-query";
import { ManualActionModal } from "./ManualActionModal";
import {
  ResponseItem,
  ResponseList,
  TimelineCenterLine,
  TimelineContainer,
  TimelineHeader,
  TimelineIconContainer,
  TimelineItem,
  TimelineItemWrapper,
  TimelineLeftCell,
  TimelineMetaBadge,
  TimelineRightCell,
  TimelineRow,
  TimelineSpacer,
  TimelineTitle,
  UserPendingActionItem,
  UserReplyItem,
} from "./TimelineTabView.styles";

const dateExtractor = (step: StepExecutionReport) => {
  const date = parseDate(step.started);
  return date ? date.getTime() : undefined;
};

const getUserResponses = (step: StepExecutionReport): UserActionResponse[] => {
  const stepVariables = step.variables;

  if (!stepVariables) {
    return [];
  }

  return Object.entries(stepVariables).map(([name, variable]) => {
    return {
      name: variable?.name || name,
      value: variable?.value || "",
      type: variable?.type || "unknown",
    };
  });
};

interface TimelineViewProps {
  steps: StepExecutionReport[];
  playbookId?: string;
  executionId?: string;
  onRefetch?: () => Promise<
    QueryObserverResult<PlaybookExecutionReport, unknown>
  >;
}

export const TimelineTabView: React.FC<TimelineViewProps> = ({
  steps,
  playbookId,
  executionId,
  onRefetch,
}) => {
  const { can } = useAuth();
  const [selectedStepId, setSelectedStepId] = useState<string | null>(null);
  // Read the step from the latest report. Once it stops waiting for an
  // answer, for example because another operator answered it, the modal closes.
  const selectedActionStep =
    steps.find(
      (step) =>
        step.step_id === selectedStepId &&
        step.automated_execution === false &&
        getStepStatusFromSoarcaStatus(step.status) ===
          StepExecutionStatus.Running,
    ) ?? null;

  const resetSelectedActionStep = () => {
    setSelectedStepId(null);
  };

  const sortedSteps = sortByNumber(steps, dateExtractor);

  return (
    <>
      <TimelineContainer>
        <TimelineCenterLine />
        {sortedSteps.map((step, stepIndex) => {
          const { step_id, status: soarcaStatus, automated_execution } = step;
          const status = getStepStatusFromSoarcaStatus(soarcaStatus);

          const isStepTerminated = status !== StepExecutionStatus.Running;
          const isStepManualAndOngoing =
            !isStepTerminated && automated_execution === false;

          // Determine if we should display the user action cards showing user responses.
          // We only display it if the step is not automated, it has been completed successfully.
          const shouldDisplayUserActionResponseCard =
            isStepTerminated && automated_execution === false;

          const userResponses = shouldDisplayUserActionResponseCard
            ? getUserResponses(step)
            : [];

          // Stagger only the first rows, so a step added late in a long
          // execution does not wait seconds before it appears.
          const stepDelay = Math.min(stepIndex, 6) * 0.15;
          let rowIndex = 0;

          return (
            <React.Fragment key={step_id}>
              <TimelineRow $delay={stepDelay + rowIndex++ * 0.15}>
                <TimelineLeftCell>
                  <StepCard step={step} />
                </TimelineLeftCell>
                <TimelineIconContainer>
                  {status === StepExecutionStatus.Running ? (
                    <Spinner
                      $variant={ThemeVariant.Warning}
                      $size={ThemeSize.Medium}
                      $withContainer
                    />
                  ) : status === StepExecutionStatus.Executed ? (
                    <Icon
                      $icon={IconCheck}
                      $round
                      $variant={ThemeVariant.Success}
                    />
                  ) : (
                    <Icon $icon={IconX} $round $variant={ThemeVariant.Error} />
                  )}
                </TimelineIconContainer>
                <TimelineRightCell>
                  <TimelineSpacer />
                </TimelineRightCell>
              </TimelineRow>
              {isStepManualAndOngoing && (
                <TimelineRow $delay={stepDelay + rowIndex++ * 0.15}>
                  <TimelineLeftCell>
                    <TimelineSpacer />
                  </TimelineLeftCell>
                  <TimelineIconContainer>
                    <Icon
                      $icon={IconExclamationCircle}
                      $round
                      $variant={ThemeVariant.Primary}
                    />
                  </TimelineIconContainer>
                  <TimelineRightCell>
                    <TimelineItemWrapper $side="right">
                      {can(Permissions.PlaybookExecute) ? (
                        <UserPendingActionCard
                          onClick={() => setSelectedStepId(step_id)}
                        />
                      ) : (
                        <NotificationCard $variant={ThemeVariant.Warning}>
                          Manual action pending. You cannot respond to this
                          action.
                        </NotificationCard>
                      )}
                    </TimelineItemWrapper>
                  </TimelineRightCell>
                </TimelineRow>
              )}
              {shouldDisplayUserActionResponseCard && (
                <TimelineRow $delay={stepDelay + rowIndex++ * 0.15}>
                  <TimelineLeftCell>
                    <TimelineSpacer />
                  </TimelineLeftCell>
                  <TimelineIconContainer>
                    <Icon
                      $icon={IconHandStop}
                      $round
                      $variant={
                        status === StepExecutionStatus.Executed
                          ? ThemeVariant.Success
                          : ThemeVariant.Error
                      }
                    />
                  </TimelineIconContainer>
                  <TimelineRightCell>
                    <TimelineItemWrapper $side="right">
                      <UserCompletedActionCard
                        stepStatus={status}
                        userResponses={userResponses}
                      />
                    </TimelineItemWrapper>
                  </TimelineRightCell>
                </TimelineRow>
              )}
            </React.Fragment>
          );
        })}
      </TimelineContainer>
      <ManualActionModal
        key={selectedActionStep?.step_id ?? "none"} // reset modal state when changing step
        activeStep={selectedActionStep}
        playbookId={playbookId}
        executionId={executionId}
        onClose={resetSelectedActionStep}
        onSuccess={onRefetch}
      />
    </>
  );
};

interface StepCardProps {
  step: StepExecutionReport;
}

const StepCard: React.FC<StepCardProps> = ({ step }) => {
  const { name, started, ended, status: soarcaStatus } = step;
  const status = getStepStatusFromSoarcaStatus(soarcaStatus);
  const isStepCompleted = status !== StepExecutionStatus.Running;
  return (
    <TimelineItemWrapper $side="left">
      <TimelineItem>
        <NotificationCard $variant={getBadgeVariantFromStepStatus(status)}>
          <Spacer $direction="vertical" $gap="xs" $align="start">
            <TimelineHeader>
              <TimelineTitle>{name || "-"}</TimelineTitle>
            </TimelineHeader>
            <TimelineMetaBadge>
              <span>{formatDateTime(started)}</span>
              {isStepCompleted && ended && (
                <>
                  <span>→</span>
                  <span>{formatDateTime(ended, true)}</span>
                  <span>
                    ({formatDuration(computeDurationMs(started, ended))})
                  </span>
                </>
              )}
            </TimelineMetaBadge>
          </Spacer>
        </NotificationCard>
      </TimelineItem>
    </TimelineItemWrapper>
  );
};

const UserCompletedActionCard: React.FC<{
  stepStatus: StepExecutionStatus;
  userResponses: UserActionResponse[];
}> = ({ stepStatus, userResponses }) => {
  const { variant, message } = getUserCompletedActionCardProperties(
    userResponses,
    stepStatus,
  );
  return (
    <UserReplyItem>
      <NotificationCard $variant={variant}>
        <Spacer $direction="vertical" $gap="xs" $align="start">
          <TimelineHeader>
            <TimelineTitle>User action</TimelineTitle>
          </TimelineHeader>
          {message ? (
            <TimelineMetaBadge>
              <span>{message}</span>
            </TimelineMetaBadge>
          ) : (
            <ResponseList>
              {userResponses.map((response, idx) => (
                <ResponseItem
                  key={idx}
                  $failed={variant === ThemeVariant.Error}
                >
                  <span>
                    {response.name}: {response.value || "no value"} (
                    {response.type || "unknown type"})
                  </span>
                </ResponseItem>
              ))}
            </ResponseList>
          )}
        </Spacer>
      </NotificationCard>
    </UserReplyItem>
  );
};

interface UserActionCardProps {
  onClick: () => void;
}
const UserPendingActionCard: React.FC<UserActionCardProps> = ({ onClick }) => {
  return (
    <UserPendingActionItem onClick={onClick}>
      <TimelineItem>
        <NotificationCard $variant={ThemeVariant.Primary}>
          <Spacer $direction="vertical" $gap="xs" $align="start">
            <TimelineHeader>
              <TimelineTitle>User action required</TimelineTitle>
            </TimelineHeader>
            <TimelineMetaBadge>
              <span>Click here to see what to do</span>
            </TimelineMetaBadge>
          </Spacer>
        </NotificationCard>
      </TimelineItem>
    </UserPendingActionItem>
  );
};
