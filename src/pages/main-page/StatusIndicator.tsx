import { useQuery } from "@tanstack/react-query";
import { css, styled } from "styled-components";

import { statusQueries } from "@/api/statusQueries";
import { getVariantColors, ThemeVariant } from "@/components/utils";
import { pulse } from "@/theme/animations";

export const StatusIndicator: React.FC<{ collapsed: boolean }> = ({
  collapsed,
}) => {
  const { data, isError, status, isFetching } = useQuery(statusQueries.ping());

  const isOnline = status === "success" && !isError && data === "pong";
  const isReconnecting = isFetching && !isOnline;
  const label = isOnline
    ? "Connected to SOARCA!"
    : isReconnecting
      ? "Reconnecting to SOARCA..."
      : "We lost contact with SOARCA!";

  return (
    <StatusLine
      $collapsed={collapsed}
      $isOnline={isOnline}
      $isReconnecting={isReconnecting}
      role="img"
      aria-label={label}
      title={label}
    />
  );
};

const StatusLine = styled.div<{
  $collapsed: boolean;
  $isOnline: boolean;
  $isReconnecting: boolean;
}>`
  position: absolute;
  top: ${({ $collapsed }) => ($collapsed ? "-0.25rem" : "auto")};
  bottom: ${({ $collapsed }) => ($collapsed ? "auto" : "-0.5rem")};
  left: 0;

  width: ${({ $collapsed }) => ($collapsed ? "2.5rem" : "100%")};
  height: ${({ $collapsed }) => ($collapsed ? "2.5rem" : "2px")};
  border: ${({ $collapsed }) => ($collapsed ? "2px solid currentColor" : "0")};
  border-radius: ${({ theme }) => theme.radius.full};

  color: ${({ theme, $isOnline, $isReconnecting }) =>
    $isOnline
      ? getVariantColors(theme, ThemeVariant.Success).solidBg
      : $isReconnecting
        ? getVariantColors(theme, ThemeVariant.Warning).solidBg
        : getVariantColors(theme, ThemeVariant.Error).solidBg};

  background-color: ${({ $collapsed }) =>
    $collapsed ? "transparent" : "currentColor"};

  ${({ $isOnline, $isReconnecting }) =>
    ($isOnline || $isReconnecting) &&
    css`
      animation: ${pulse} 2s cubic-bezier(0.4, 0, 0.6, 1) infinite;
    `}
`;
