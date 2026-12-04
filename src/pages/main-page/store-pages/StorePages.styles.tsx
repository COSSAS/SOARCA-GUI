import styled from "styled-components";

export const ResourceNotice = styled.div`
  margin: ${({ theme }) => `${theme.spacing.md} ${theme.spacing.lg} 0`};
`;

export const TableTabs = styled.nav`
  display: flex;
  flex-shrink: 0;
  gap: ${({ theme }) => theme.spacing.lg};

  margin: 0 ${({ theme }) => theme.spacing.lg};
  padding-top: ${({ theme }) => theme.spacing.sm};
  border-bottom: 1px solid ${({ theme }) => theme.colors.dataTable.border};

  a {
    display: block;

    padding: ${({ theme }) => `${theme.spacing.sm} ${theme.spacing.md}`};
    border-bottom: 2px solid transparent;

    font: ${({ theme }) => theme.typography.body.font};
    color: ${({ theme }) => theme.colors.text.secondary};
  }

  a[aria-current="page"] {
    border-bottom-color: ${({ theme }) => theme.colors.primary.main};
    color: ${({ theme }) => theme.colors.primary.main};
  }

  a:focus-visible {
    outline: 2px solid ${({ theme }) => theme.colors.primary.main};
    outline-offset: -2px;
  }
`;

export const TableText = styled.span`
  overflow: hidden;
  display: inline-block;

  max-width: 100%;

  text-overflow: ellipsis;
  white-space: nowrap;
  vertical-align: middle;
`;

export const Mono = styled.span`
  overflow: hidden;
  display: inline-block;

  max-width: 100%;

  font: ${({ theme }) => theme.typography.code.font};
  color: ${({ theme }) => theme.colors.text.primary};
  text-overflow: ellipsis;
  white-space: nowrap;
  vertical-align: middle;

  [data-current] & {
    color: ${({ theme }) => theme.colors.success.text};
  }
`;

export const Muted = styled.span`
  font: ${({ theme }) => theme.typography.caption.font};
  color: ${({ theme }) => theme.colors.text.secondary};
`;

export const SourceControls = styled.div`
  display: grid;
  grid-template-columns: 10rem minmax(0, 1fr);
  gap: ${({ theme }) => theme.spacing.sm};
  align-items: start;
`;

export const RowActions = styled.div`
  display: flex;
  gap: ${({ theme }) => theme.spacing.xs};
  justify-content: flex-end;
  min-height: ${({ theme }) => theme.control_height.sm};

  button {
    width: ${({ theme }) => theme.control_height.sm};
    padding: 0;
    border-color: transparent;
  }
`;
