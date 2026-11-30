import type { TablerIcon } from "@tabler/icons-react";
import styled from "styled-components";

import Icon from "./Icon";
import { getVariantColors, ThemeSize, ThemeVariant } from "./utils";

export interface IconButtonProps extends Omit<
  React.ButtonHTMLAttributes<HTMLButtonElement>,
  "children"
> {
  $icon: TablerIcon;
  /** Read by screen readers and shown as the tooltip. */
  $label: string;
  /** Color on hover. Defaults to primary. */
  $variant?: ThemeVariant;
}

const Square = styled.button<{ $variant: ThemeVariant }>`
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;

  width: ${({ theme }) => theme.control_height.sm};
  height: ${({ theme }) => theme.control_height.sm};
  border-radius: ${({ theme }) => theme.radius.sm};

  color: ${({ theme }) => theme.colors.text.tertiary};

  transition:
    background-color ${({ theme }) => theme.transitions.fast},
    color ${({ theme }) => theme.transitions.fast};

  &:hover:not(:disabled) {
    color: ${({ theme, $variant }) => getVariantColors(theme, $variant).border};
    background: ${({ theme, $variant }) =>
      `color-mix(in srgb, ${getVariantColors(theme, $variant).border} 12%, transparent)`};
  }

  &:focus-visible {
    outline: 2px solid ${({ theme }) => theme.colors.primary.main};
    outline-offset: -2px;
  }

  &:disabled {
    cursor: not-allowed;
    opacity: ${({ theme }) => theme.interactions.disabledOpacity};
  }
`;

/**
 * Borderless icon-only button for actions such as add, edit, save or remove.
 * It is as tall as a small control, so it fits in a list row without making it taller.
 * @param $icon - Tabler icon component.
 * @param $label - Accessible name and tooltip.
 * @param $variant - Hover color (default: primary).
 * @example
 * <IconButton $icon={IconTrash} $label="Remove variable" $variant={ThemeVariant.Error} onClick={remove} />
 */
export const IconButton: React.FC<IconButtonProps> = ({
  $icon,
  $label,
  $variant = ThemeVariant.Primary,
  type = "button",
  ...rest
}) => (
  <Square
    type={type}
    $variant={$variant}
    aria-label={$label}
    title={$label}
    {...rest}
  >
    <Icon $icon={$icon} $size={ThemeSize.Medium} />
  </Square>
);

export default IconButton;
