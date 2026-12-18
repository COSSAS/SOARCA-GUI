import styled from "styled-components";

export const VariableList = styled.div`
  display: grid;
  grid-template-columns: max-content 1fr;
  row-gap: ${({ theme }) => theme.spacing.md};
  column-gap: ${({ theme }) => theme.spacing.lg};
  align-items: center;
`;

export const VariableRow = styled.div`
  display: contents;
`;

export const VariableLabel = styled.div`
  display: flex;
  flex-shrink: 0;
  gap: ${({ theme }) => theme.spacing.xs};
  align-items: center;

  font: ${({ theme }) => theme.typography.body.font};
  color: ${({ theme }) => theme.colors.text.primary};
`;

export const VariableName = styled.span`
  font-weight: 600;
`;

export const VariableType = styled.span`
  font-style: italic;
  color: ${({ theme }) => theme.colors.text.tertiary};
`;

export const VariableInputContainer = styled.div`
  min-width: 0;
`;
