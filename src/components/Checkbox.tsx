import React from "react";
import styled from "styled-components";

const CheckboxLabel = styled.label`
  cursor: pointer;

  display: inline-flex;
  gap: ${({ theme }) => theme.spacing.sm};
  align-items: center;

  font: ${({ theme }) => theme.typography.body.font};
  color: ${({ theme }) => theme.colors.text.primary};

  &:has(input:disabled) {
    cursor: default;
  }
`;

const CheckboxInput = styled.input`
  cursor: inherit;

  position: relative;

  flex-shrink: 0;

  width: 16px;
  height: 16px;
  margin: 0;
  border: 2px solid ${({ theme }) => theme.colors.border.medium};
  border-radius: ${({ theme }) => theme.radius.sm};

  appearance: none;
  background: ${({ theme }) => theme.colors.background.primary};
  outline: none;

  transition: all ${({ theme }) => theme.transitions.base};

  &:hover:not(:disabled) {
    border-color: ${({ theme }) => theme.colors.primary.main};
  }

  &:focus-visible {
    outline: 2px solid ${({ theme }) => theme.colors.primary.main};
    outline-offset: 2px;
  }

  &:checked {
    border-color: ${({ theme }) => theme.colors.primary.main};
    background: ${({ theme }) => theme.colors.primary.main};
  }

  /* The check mark: the bottom and right borders of a rotated box. */
  &:checked::after {
    content: "";

    position: absolute;
    top: 50%;
    left: 50%;
    /* Shifted up a little: the rotated L looks low when its box is centered. */
    transform: translate(-50%, -60%) rotate(45deg);

    width: 4px;
    height: 8px;
    border: solid ${({ theme }) => theme.colors.background.primary};
    border-width: 0 2px 2px 0;
  }

  &:disabled {
    opacity: ${({ theme }) => theme.interactions.disabledOpacity};
  }
`;

export interface CheckboxProps extends Omit<
  React.ComponentPropsWithRef<"input">,
  "type"
> {
  $label: React.ReactNode;
}

/**
 * Checkbox with its label, styled for the light and dark themes.
 * @param $label - Text next to the box. Clicking it toggles the box.
 * @example
 * <Checkbox $label="Constant" checked={constant} onChange={(e) => setConstant(e.target.checked)} />
 */
export const Checkbox: React.FC<CheckboxProps> = ({
  $label,
  className,
  style,
  ...rest
}) => (
  <CheckboxLabel className={className} style={style}>
    <CheckboxInput type="checkbox" {...rest} />
    {$label}
  </CheckboxLabel>
);
