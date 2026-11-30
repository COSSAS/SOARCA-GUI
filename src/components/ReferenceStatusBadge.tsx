import type { PropsWithChildren } from "react";
import styled from "styled-components";

import { Badge } from "./Badge";
import { ThemeVariant } from "./utils";
import type { ReferenceStatus } from "@/types";

export const STATUS_LABELS: Record<ReferenceStatus, string> = {
  ok: "OK",
  missing: "Missing",
  deleted: "Deleted",
  destroyed: "Destroyed",
  invalid: "Invalid",
  type_mismatch: "Type mismatch",
};

export const STATUS_HINTS: Record<ReferenceStatus, string> = {
  ok: "The value can be read.",
  missing: "The source or the pinned version does not exist.",
  deleted:
    "This version was deleted. It can still be restored in the secret backend.",
  destroyed: "This version was destroyed and cannot be restored.",
  invalid: "SOARCA cannot read this secret.",
  type_mismatch: "The source type does not match the expected type.",
};

const STATUS_VARIANTS: Record<ReferenceStatus, ThemeVariant> = {
  ok: ThemeVariant.Success,
  missing: ThemeVariant.Error,
  deleted: ThemeVariant.Warning,
  destroyed: ThemeVariant.Error,
  invalid: ThemeVariant.Error,
  type_mismatch: ThemeVariant.Warning,
};

/** Colours a mapped source by whether SOARCA can read it. Shows the status unless given other text. */
export const ReferenceStatusBadge = ({
  status,
  children = STATUS_LABELS[status],
}: PropsWithChildren<{ status: ReferenceStatus }>) => (
  <Badge $variant={STATUS_VARIANTS[status]} title={STATUS_HINTS[status]}>
    {children}
  </Badge>
);

const StatusText = styled.span<{
  $variant?: ThemeVariant;
  $truncate?: boolean;
}>`
  overflow: ${({ $truncate }) => ($truncate ? "hidden" : "visible")};
  flex-shrink: ${({ $truncate }) => ($truncate ? 1 : 0)};

  min-width: 0;

  font: ${({ theme }) => theme.typography.caption.font};
  color: ${({ theme, $variant }) =>
    $variant ? theme.colors[$variant].text : theme.colors.text.tertiary};
  text-overflow: ${({ $truncate }) => ($truncate ? "ellipsis" : "clip")};
  white-space: ${({ $truncate }) => ($truncate ? "nowrap" : "normal")};
`;

/** The same status as plain coloured text, for a dense list. Without a status the check failed. */
export const ReferenceStatusText = ({
  status,
  title,
  children,
  truncate,
  ariaLabel,
}: PropsWithChildren<{
  status?: ReferenceStatus;
  title?: string;
  truncate?: boolean;
  ariaLabel?: string;
}>) => (
  <StatusText
    $variant={status ? STATUS_VARIANTS[status] : undefined}
    $truncate={truncate}
    title={
      title ??
      (status ? STATUS_HINTS[status] : "SOARCA could not check this source.")
    }
    aria-label={ariaLabel}
  >
    {children ?? (status ? STATUS_LABELS[status] : "Unknown")}
  </StatusText>
);
