import styled from "styled-components";
import { getControlSize, ThemeSize } from "./utils";

interface ControlSizeProps {
  $size?: ThemeSize;
}

/**
 * Standard form input with theme-based styling, focus states, and validation support.
 * Provides hover and focus states with border color transitions and subtle shadows.
 * Automatically fills container width with proper box-sizing for predictable layouts.
 * @param $size - Same sizes as Button, so an Input and a Button of the same size line up. Defaults to Medium.
 * @example
 * <Input type="text" placeholder="Enter your name" />
 * @example
 * <Input type="search" $size={ThemeSize.Small} placeholder="Search" />
 */
export const Input = styled.input<ControlSizeProps & { $hasError?: boolean }>`
  width: 100%;
  border: 1px solid
    ${({ theme, $hasError }) =>
      $hasError ? theme.colors.error.border : theme.colors.border.medium};
  border-radius: ${({ theme }) => theme.radius.md};

  ${({ $size = ThemeSize.Medium, theme }) => {
    const { height, paddingX } = getControlSize(theme, $size);
    return `
      height: ${height};
      padding: 0 ${paddingX};
    `;
  }};

  font: ${({ theme }) => theme.typography.body.font};
  font-size: ${({ $size = ThemeSize.Medium, theme }) =>
    getControlSize(theme, $size).fontSize};
  color: ${({ theme }) => theme.colors.text.primary};

  background: ${({ theme }) => theme.colors.background.primary};

  transition: border-color ${({ theme }) => theme.transitions.base};

  &::placeholder {
    color: ${({ theme }) => theme.colors.text.placeholder};
  }

  &:hover {
    border-color: ${({ theme }) => theme.colors.primary.hover};
  }
  &:focus {
    border-color: ${({ theme }) => theme.colors.primary.main};
    outline: none;
    box-shadow:
      0 0 8px 0px ${({ theme }) => theme.colors.primary.main}20,
      0 0 12px 0px ${({ theme }) => theme.colors.primary.main}10;
  }

  &:disabled {
    cursor: not-allowed;
    opacity: 0.5;
    background: ${({ theme }) => theme.colors.background.secondary};
  }
`;

/**
 * Form group container for label + input pairs with consistent spacing.
 * Stacks label and input vertically with a small gap and adds bottom margin between groups.
 * Last FormGroup automatically removes bottom margin to prevent unnecessary spacing.
 * @example
 * <FormGroup>
 *   <FormLabel htmlFor="email">Email</FormLabel>
 *   <Input id="email" type="email" />
 * </FormGroup>
 */
export const FormGroup = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.sm};
  margin-bottom: ${({ theme }) => theme.spacing.lg};

  &:last-child {
    margin-bottom: 0;
  }
`;

/**
 * Form label component with secondary text color for accessibility and visual hierarchy.
 * Should be paired with form inputs using the htmlFor attribute for proper association.
 * @example
 * <FormLabel htmlFor="username">Username</FormLabel>
 * <Input id="username" type="text" />
 */
export const FormLabel = styled.label`
  font: ${({ theme }) => theme.typography.bodyMedium.font};
  color: ${({ theme }) => theme.colors.text.secondary};
`;

const RequiredText = styled.span`
  margin-left: ${({ theme }) => theme.spacing.md};
  font: ${({ theme }) => theme.typography.small.font};
  color: ${({ theme }) => theme.colors.error.text};
`;

export const RequiredMark = () => (
  <RequiredText aria-hidden="true">Required</RequiredText>
);

export const FieldError = styled.span`
  font: ${({ theme }) => theme.typography.small.font};
  color: ${({ theme }) => theme.colors.error.text};
`;

/**
 * Form container wrapper that stacks form groups vertically with consistent spacing.
 * Provides a semantic form element with flexbox layout for predictable child alignment.
 * @example
 * <FormContainer onSubmit={handleSubmit}>
 *   <FormGroup>
 *     <FormLabel>Name</FormLabel>
 *     <Input type="text" />
 *   </FormGroup>
 *   <Button type="submit">Submit</Button>
 * </FormContainer>
 */
export const FormContainer = styled.form`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.lg};
`;
