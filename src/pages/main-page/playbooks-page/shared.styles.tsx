import styled from "styled-components";

// Shared layout components
export const TwoColumnLayout = styled.div`
  display: grid;
  grid-template-columns: 40% 60%;
  gap: ${({ theme }) => theme.spacing.lg};
  align-items: start;

  width: 100%;

  @media (max-width: 1200px) {
    grid-template-columns: 1fr;
  }
`;

// JSON Editor components
export const EditorContainer = styled.div`
  width: 100%;
  margin-bottom: ${({ theme }) => theme.spacing.lg};
`;

export const ErrorMessage = styled.div`
  margin-bottom: ${({ theme }) => theme.spacing.md};
  padding: ${({ theme }) => theme.spacing.sm};
  border: 1px solid ${({ theme }) => theme.colors.error.border};
  border-radius: ${({ theme }) => theme.radius.sm};

  font: ${({ theme }) => theme.typography.body.font};
  color: ${({ theme }) => theme.colors.error.text};

  background-color: ${({ theme }) => theme.colors.error.bg};
`;

export const ActionButtons = styled.div`
  display: flex;
  gap: ${({ theme }) => theme.spacing.md};
  justify-content: flex-end;
`;
