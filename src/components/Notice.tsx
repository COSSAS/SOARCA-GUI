import type { ReactNode } from "react";
import styled from "styled-components";

import { Button } from "./Button";
import { NotificationCard } from "./NotificationCard";
import { ThemeSize, ThemeVariant } from "./utils";

const Message = styled.p`
  margin: 0;
  color: inherit;
`;

const RetryButton = styled(Button)`
  align-self: flex-start;
`;

/**
 * A card at the top of the form or section it belongs to. Primary for
 * information, Warning (default) when data or an operation is not available,
 * Error when the user's own action failed or is blocked.
 */
export function Notice({
  variant = ThemeVariant.Warning,
  message,
  children,
  onRetry,
  retrying = false,
}: {
  variant?: ThemeVariant;
  message: ReactNode;
  /** Shown below the message, for example a list of problems. */
  children?: ReactNode;
  onRetry?: () => void;
  retrying?: boolean;
}) {
  return (
    <NotificationCard
      $variant={variant}
      role={variant === ThemeVariant.Primary ? "status" : "alert"}
    >
      <Message>{message}</Message>
      {children}
      {onRetry && (
        <RetryButton
          type="button"
          $size={ThemeSize.Small}
          $ghost
          disabled={retrying}
          onClick={onRetry}
        >
          Try again
        </RetryButton>
      )}
    </NotificationCard>
  );
}
