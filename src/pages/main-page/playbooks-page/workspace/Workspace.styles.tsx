import styled from "styled-components";

import { ScrollArea } from "@/components";

import { panelWidth } from "./SidePanel.styles";

// Fills MainArea directly so panels scroll independently inside the viewport.
export const DetailPage = styled.div`
  overflow: hidden;
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.lg};

  min-height: 0;
  padding: ${({ theme }) => theme.spacing.lg};
`;

export const DetailHeader = styled.header`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.spacing.md};
  align-items: center;
  justify-content: space-between;
`;

export const TitleRow = styled.div`
  display: flex;
  flex: 1 1 20rem;
  gap: ${({ theme }) => theme.spacing.sm};
  align-items: center;

  min-width: 0;
`;

export const PageTitle = styled.h2`
  overflow: hidden;

  margin: 0;

  font: ${({ theme }) => theme.typography.h2.font};
  color: ${({ theme }) => theme.colors.text.primary};
  text-overflow: ellipsis;
  white-space: nowrap;
`;

export const WorkspaceScroll = styled(ScrollArea)`
  flex: 1;
`;

// Both panels are wide, so commands and scripts fit.
export const DetailBody = styled.div<{
  $stepCollapsed: boolean;
  $detailsCollapsed: boolean;
}>`
  display: grid;
  grid-template-columns:
    ${({ $stepCollapsed }) => panelWidth($stepCollapsed)}
    minmax(15rem, 1fr)
    ${({ $detailsCollapsed }) => panelWidth($detailsCollapsed)};
  flex: 1;
  gap: ${({ theme }) => theme.spacing.lg};

  min-height: 0;

  transition: grid-template-columns ${({ theme }) => theme.transitions.base};

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

export const DiagramFrame = styled.div`
  position: relative;

  overflow: hidden;

  min-height: 0;
  border: 1px solid ${({ theme }) => theme.colors.border.light};

  background: ${({ theme }) => theme.colors.background.primary};
`;

export const PaletteOverlay = styled.div`
  position: absolute;
  z-index: 3;
  top: ${({ theme }) => theme.spacing.md};
  left: ${({ theme }) => theme.spacing.md};
`;
