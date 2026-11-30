import styled, { css } from "styled-components";

import { ScrollArea } from "@/components";

type Side = "left" | "right";

// Side panels grow with wide screens, within these limits.
const PANEL_WIDTH = "clamp(24rem, 26vw, 36rem)";
const COLLAPSED_PANEL_WIDTH = "2.5rem";
const PANEL_BORDERS_WIDTH = "2px";

export const panelWidth = (collapsed: boolean) =>
  collapsed ? COLLAPSED_PANEL_WIDTH : PANEL_WIDTH;

const fadeWhenCollapsed = css<{ $collapsed: boolean }>`
  opacity: ${({ $collapsed }) => ($collapsed ? 0 : 1)};
  transition: opacity ${({ theme }) => theme.transitions.base};
`;

// The edge facing the canvas turns primary while collapsed.
export const SidePanel = styled.aside<{ $side: Side; $collapsed: boolean }>`
  overflow: hidden;
  display: flex;
  flex-direction: column;

  min-height: 0;
  border: 1px solid ${({ theme }) => theme.colors.border.light};
  border-inline-start-color: ${({ theme, $side, $collapsed }) =>
    $side === "right" && $collapsed
      ? theme.colors.primary.main
      : theme.colors.border.light};
  border-inline-end-color: ${({ theme, $side, $collapsed }) =>
    $side === "left" && $collapsed
      ? theme.colors.primary.main
      : theme.colors.border.light};

  background: ${({ theme }) => theme.colors.background.primary};
`;

// The toggle sits on the canvas side and keeps its place while the panel shrinks.
export const SidePanelHeader = styled.div<{ $side: Side }>`
  display: flex;
  flex-direction: ${({ $side }) => ($side === "left" ? "row-reverse" : "row")};
  flex-shrink: 0;
  gap: ${({ theme }) => theme.spacing.sm};
  align-items: center;

  padding-block: ${({ theme }) => `${theme.spacing.md} ${theme.spacing.sm}`};
  padding-inline: ${({ theme, $side }) =>
    $side === "left"
      ? `${theme.spacing.lg} ${theme.spacing.xs}`
      : `${theme.spacing.xs} ${theme.spacing.lg}`};
`;

export const SidePanelHeading = styled.div<{ $collapsed: boolean }>`
  display: flex;
  flex: 1;
  gap: ${({ theme }) => theme.spacing.sm};
  align-items: center;

  min-width: 0;

  ${fadeWhenCollapsed}
`;

export const SidePanelTitle = styled.h3`
  overflow: hidden;
  display: flex;
  flex: 1;
  gap: ${({ theme }) => theme.spacing.sm};
  align-items: center;

  min-width: 0;

  font: ${({ theme }) => theme.typography.h3.font};
  color: ${({ theme }) => theme.colors.text.primary};
  white-space: nowrap;
`;

/** A step name with its type next to it, on the same baseline. */
export const StepTitleText = styled.span`
  display: flex;
  gap: ${({ theme }) => theme.spacing.sm};
  align-items: baseline;

  min-width: 0;
  /* Keeps the type clear of the header buttons when the name is cut off. */
  padding-inline-end: ${({ theme }) => theme.spacing.md};

  & > :first-child {
    overflow: hidden;
    text-overflow: ellipsis;
  }
`;

export const StepTitleType = styled.span`
  flex-shrink: 0;
  font: ${({ theme }) => theme.typography.caption.font};
  color: ${({ theme }) => theme.colors.text.tertiary};
`;

export const SidePanelToggle = styled.button`
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;

  width: 2rem;
  height: 2rem;
  border-radius: ${({ theme }) => theme.radius.md};

  color: ${({ theme }) => theme.colors.primary.main};

  &:hover {
    background: ${({ theme }) => theme.colors.background.secondary};
  }

  &:focus-visible {
    outline: 2px solid ${({ theme }) => theme.colors.primary.main};
    outline-offset: -2px;
  }
`;

// Fixed width so the content does not reflow while the panel animates.
type SidePanelContentProps = { $collapsed: boolean };

const sidePanelContent = css<SidePanelContentProps>`
  flex: 1;
  width: calc(${PANEL_WIDTH} - ${PANEL_BORDERS_WIDTH});

  ${fadeWhenCollapsed}
`;

export const SidePanelContent = styled(ScrollArea)<SidePanelContentProps>`
  ${sidePanelContent}
`;

/** Content of a tabbed panel. It does not scroll, the tab content below the tabs does. */
export const SidePanelTabbedContent = styled.div<SidePanelContentProps>`
  display: flex;
  flex-direction: column;
  min-height: 0;

  ${sidePanelContent}
`;

export const SidePanelInner = styled.div`
  padding: ${({ theme }) => `${theme.spacing.sm} ${theme.spacing.lg} ${theme.spacing.lg}`};
`;
