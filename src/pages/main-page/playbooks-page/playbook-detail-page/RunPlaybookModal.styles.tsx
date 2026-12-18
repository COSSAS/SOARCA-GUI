import styled from "styled-components";

export const Description = styled.p`
  margin-bottom: ${({ theme }) => theme.spacing.lg};
  font: ${({ theme }) => theme.typography.body.font};
  color: ${({ theme }) => theme.colors.text.secondary};
`;
