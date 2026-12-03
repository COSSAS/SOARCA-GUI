import { spin } from "@/theme/animations";
import type { TablerIcon } from "@tabler/icons-react";
import styled, { css } from "styled-components";
import { Icon } from "./Icon";
import {
  getControlSize,
  getVariantColors,
  ThemeSize,
  ThemeVariant,
} from "./utils";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  $variant?: ThemeVariant;
  $ghost?: boolean;
  $size?: ThemeSize;
  $fullWidth?: boolean;
  $loading?: boolean;
}

/**
 * Button component with multiple variants, sizes, ghost mode (transparent background), and width options.
 * Supports all standard button HTML attributes and provides theme-based styling with smooth transitions.
 * Includes disabled state handling with reduced opacity and cursor changes.
 * @param $variant - Color variant: "primary" (blue), "success" (green), "warning" (yellow), "error" (red), "accent" (purple). Defaults to "primary".
 * @param $ghost - When true, renders with transparent background and colored border/text. Hover fills with solid color. Defaults to false.
 * @param $size - Size preset, shared with Input and Select: "sm" (28px, 14px text), "md" (34px), "lg" (42px). Defaults to "md".
 * @param $fullWidth - When true the button takes the full width of its container, useful in forms. Defaults to false.
 * @param $loading - Reserves space for a spinner and prevents activation while loading.
 * @example
 * // Primary full-width button
 * <Button $fullWidth onClick={handleSubmit}>Submit</Button>
 * @example
 * // Ghost error button
 * <Button $variant="error" $ghost disabled>Delete</Button>
 * @example
 * // Large success button
 * <Button $variant="success" $size={ThemeSize.Large}>Complete Task</Button>
 */
export const Button = styled.button.attrs<ButtonProps>(({ $loading }) => ({
  ...($loading !== undefined ? { "aria-busy": $loading || undefined } : {}),
  ...($loading
    ? {
        "aria-disabled": true,
        onClick: (event: React.MouseEvent<HTMLButtonElement>) => {
          event.preventDefault();
          event.stopPropagation();
        },
      }
    : {}),
}))<ButtonProps>`
  display: inline-flex;
  align-items: center;
  justify-content: center;

  ${({ $fullWidth }) => ($fullWidth ? "width: 100%;" : "")}

  ${({ $size = ThemeSize.Medium, theme }) => {
    const { height, paddingX, gap } = getControlSize(theme, $size);
    return `
      gap: ${gap};
      height: ${height};
      padding: 0 ${paddingX};
    `;
  }}

  border-radius: ${({ theme }) => theme.radius.md};

  ${({ $variant = ThemeVariant.Primary, $ghost, $loading, theme }) => {
    const colors = getVariantColors(theme, $variant);
    const darken = (amount: string) =>
      `color-mix(in srgb, ${colors.solidBg}, ${theme.colors.shade} ${amount})`;
    const hoverBg = $ghost
      ? colors.solidBg
      : darken(theme.interactions.hoverDarken);
    const activeBg = darken(theme.interactions.activeDarken);
    const disabledBorder = $ghost
      ? theme.colors.gray[500]
      : theme.colors.gray[300];

    // A filled button always has a border in the same color as its fill.
    return `
      border: 1px solid ${$ghost && !$loading ? colors.border : colors.solidBg};
      background-color: ${$ghost && !$loading ? "transparent" : colors.solidBg};

      color: ${$ghost && !$loading ? colors.border : colors.solidText};

      &:hover:not(:disabled):not([aria-busy="true"]) {
        border-color: ${hoverBg};
        background-color: ${hoverBg};
      }

      &:active:not(:disabled):not([aria-busy="true"]) {
        border-color: ${activeBg};
        background-color: ${activeBg};
      }

      ${
        $ghost
          ? `
        &:is(:hover, :active):not(:disabled):not([aria-busy="true"]) {
          color: ${colors.solidText};
        }
      `
          : ""
      }

      &:disabled {
        border-color: ${disabledBorder};
        background-color: ${$ghost ? "transparent" : theme.colors.gray[300]};
        opacity: ${theme.interactions.disabledOpacity};

        color: ${theme.colors.gray[500]};

        cursor: not-allowed;
      }
    `;
  }}

  ${({
    $loading,
    $size = ThemeSize.Medium,
    $variant = ThemeVariant.Primary,
    theme,
  }) =>
    $loading !== undefined &&
    css`
      --button-indicator-offset: calc(
        ${getControlSize(theme, $size).paddingX} + 0.25rem
      );

      position: relative;
      padding-inline: calc(${getControlSize(theme, $size).paddingX} + 1.5rem);

      &::after {
        content: "";

        position: absolute;
        top: calc(50% - 0.5rem);
        right: var(--button-indicator-offset);

        display: ${$loading ? "block" : "none"};

        width: 1rem;
        height: 1rem;
        border: 2px solid ${getVariantColors(theme, $variant).solidText};
        border-top-color: ${getVariantColors(theme, $variant).solidBg};
        border-radius: 50%;

        animation: ${spin} 0.8s linear infinite;
      }

      &:disabled::after {
        border-top-color: ${theme.colors.gray[300]};
      }

      > .button-indicator {
        position: absolute;
        top: calc(50% - 0.5rem);
        right: var(--button-indicator-offset);
        transform: translateX(-${theme.spacing.xs});

        opacity: 0;

        transition:
          opacity ${theme.transitions.base},
          transform ${theme.transitions.base};
      }

      &:is(:hover, :focus-visible):not([aria-disabled="true"])
        > .button-indicator {
        transform: translateX(0);
        opacity: 1;
      }
    `}

  font: ${({ theme }) => theme.typography.bodyMedium.font};
  font-size: ${({ $size = ThemeSize.Medium, theme }) =>
    getControlSize(theme, $size).fontSize};

  transition:
    background-color ${({ theme }) => theme.transitions.fast},
    border-color ${({ theme }) => theme.transitions.fast},
    color ${({ theme }) => theme.transitions.fast};
`;

export const ButtonIndicator = ({ $icon }: { $icon: TablerIcon }) => (
  <Icon $icon={$icon} className="button-indicator" />
);
