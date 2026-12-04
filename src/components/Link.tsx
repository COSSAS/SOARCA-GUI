import React from "react";
import { Link as RouterLink } from "react-router";
import styled from "styled-components";

const StyledLink = styled.a<{ $subtle?: boolean }>`
  display: inline-flex;
  gap: ${({ theme }) => theme.spacing.sm};
  align-items: center;

  font: ${({ theme }) => theme.typography.body.font};
  ${({ $subtle, theme }) =>
    $subtle
      ? `
        color: ${theme.colors.text.tertiary};
        &:hover { color: ${theme.colors.text.secondary}; }
      `
      : `
        color: ${theme.colors.primary.main};
        &:hover { color: ${theme.colors.primary.hover}; }
      `}

  transition: all ${({ theme }) => theme.transitions.base};

  svg {
    flex-shrink: 0;
  }

  &:active {
    transform: scale(0.98);
  }
`;

interface LinkProps extends Omit<
  React.AnchorHTMLAttributes<HTMLAnchorElement>,
  "href"
> {
  /** Muted text color instead of the primary color. */
  $subtle?: boolean;
  /** Target path. Internal "/..." paths use the router; others use normal navigation. */
  $to: string;
}

export const Link: React.FC<LinkProps> = ({ $to, ...rest }) =>
  $to.startsWith("/") ? (
    <StyledLink as={RouterLink} to={$to} {...rest} />
  ) : (
    <StyledLink href={$to} {...rest} />
  );
