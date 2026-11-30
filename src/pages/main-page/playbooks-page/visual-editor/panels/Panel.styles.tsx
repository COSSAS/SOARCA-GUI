import styled from "styled-components";

import { FormGroup, FormLabel, ScrollArea } from "@/components";

/**
 * A tabbed panel: PanelHeader with the notices and the tabs stays in place,
 * and PanelTabContent below it scrolls. Use it in a `tabbed` side panel.
 */
export const PanelBody = styled.div`
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
`;

export const PanelHeader = styled.div`
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  gap: ${({ theme }) => theme.spacing.lg};

  padding: ${({ theme }) => `${theme.spacing.sm} ${theme.spacing.lg} 0`};
`;

// Stronger than the field labels below it.
export const SectionTitle = styled.div`
  margin-bottom: ${({ theme }) => theme.spacing.xs};
  font: ${({ theme }) => theme.typography.h3.font};
  color: ${({ theme }) => theme.colors.text.primary};
`;

export const SectionHeading = styled.div`
  display: flex;
  gap: ${({ theme }) => theme.spacing.xs};
  align-items: center;
`;

/** As tall as a small button, so showing the "New" button does not move the list. */
export const ListHeadingRow = styled.div`
  display: flex;
  gap: ${({ theme }) => theme.spacing.sm};
  align-items: center;
  justify-content: space-between;

  min-height: ${({ theme }) => theme.control_height.sm};
`;

export const Hint = styled.p`
  font: ${({ theme }) => theme.typography.caption.font};
  color: ${({ theme }) => theme.colors.text.tertiary};
  text-wrap: pretty;
`;

export const IssueList = styled.ul`
  padding-left: ${({ theme }) => theme.spacing.lg};
  font: ${({ theme }) => theme.typography.caption.font};
`;

/** Grows with its text instead of scrolling. */
export const TextArea = styled.textarea`
  resize: none;

  overflow: hidden;

  width: 100%;
  min-height: 4.5rem;
  padding: ${({ theme }) => theme.spacing.sm};
  border: 1px solid ${({ theme }) => theme.colors.border.medium};
  border-radius: ${({ theme }) => theme.radius.md};

  font: ${({ theme }) => theme.typography.caption.font};
  color: ${({ theme }) => theme.colors.text.primary};

  background: ${({ theme }) => theme.colors.background.primary};

  &:focus {
    border-color: ${({ theme }) => theme.colors.primary.main};
    outline: none;
  }
`;

/** Puts the control or value of a code field in the code font, without a box of its own. */
export const CodeFont = styled.div`
  display: contents;

  && * {
    font-family: ${({ theme }) => theme.fonts.family.mono};
  }
`;

export const NotSetText = styled.span`
  color: ${({ theme }) => theme.colors.text.placeholder};
`;

/** Floats over the top left of the canvas. */
export const PaletteList = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.xs};

  padding: ${({ theme }) => theme.spacing.xs};
  border: 1px solid ${({ theme }) => theme.colors.border.light};
  border-radius: ${({ theme }) => theme.radius.md};

  background: ${({ theme }) => theme.colors.background.primary};
  box-shadow: ${({ theme }) => theme.shadows.md};
`;

export const PaletteHeading = styled.div`
  display: flex;
  justify-content: center;
`;

// The grid row animates between 0fr and 1fr, so the toolbar keeps its width.
export const PaletteItems = styled.div<{ $collapsed: boolean }>`
  display: grid;
  grid-template-rows: ${({ $collapsed }) => ($collapsed ? "0fr" : "1fr")};
  margin-block: ${({ theme, $collapsed }) =>
    $collapsed ? `calc(-1 * ${theme.spacing.xs} / 2)` : 0};
  transition:
    grid-template-rows ${({ theme }) => theme.transitions.base},
    margin-block ${({ theme }) => theme.transitions.base};
`;

export const PaletteItemsInner = styled.div`
  overflow: hidden;
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.xs};

  min-height: 0;
`;

export const SelectionList = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.xs};
`;

export const ItemButton = styled.button.attrs({ type: "button" })`
  padding: ${({ theme }) => theme.spacing.sm};
  border: 1px solid ${({ theme }) => theme.colors.border.light};

  font: ${({ theme }) => theme.typography.caption.font};
  color: ${({ theme }) => theme.colors.text.primary};
  text-align: start;

  background: ${({ theme }) => theme.colors.background.primary};

  transition: border-color ${({ theme }) => theme.transitions.fast};

  &:hover:not(:disabled) {
    border-color: ${({ theme }) => theme.colors.primary.main};
  }

  &:disabled {
    cursor: not-allowed;
    opacity: ${({ theme }) => theme.interactions.disabledOpacity};
  }
`;

/** Square, so the palette is one narrow column of step icons. */
export const PaletteItem = styled(ItemButton)`
  cursor: grab;

  display: flex;
  align-items: center;
  justify-content: center;

  width: ${({ theme }) => theme.control_height.md};
  height: ${({ theme }) => theme.control_height.md};
  padding: 0;
`;

/** Error (blocks saving) or warning under a field. */
export const FieldMessage = styled.div<{ $blocking?: boolean }>`
  font: ${({ theme }) => theme.typography.caption.font};
  color: ${({ theme, $blocking }) =>
    $blocking ? theme.colors.error.text : theme.colors.warning.text};
`;

// Small tabs fit the panel, with labels at body size so they read before the fields.
export const PanelTabBar = styled.div`
  border-bottom: 1px solid ${({ theme }) => theme.colors.border.light};

  & button {
    font: ${({ theme }) => theme.typography.body.font};
  }
`;

export const PanelTabScroll = styled(ScrollArea)`
  flex: 1;
`;

export const PanelTabInner = styled.div`
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.md};

  padding: ${({ theme }) => theme.spacing.lg};

  & > * + * {
    padding-top: ${({ theme }) => theme.spacing.md};
    border-top: 1px solid ${({ theme }) => theme.colors.border.light};
  }

  /* Fields sit close together and the section gap spaces them. Modals keep the form style. */
  & ${FormGroup}:not(dialog *) {
    gap: ${({ theme }) => theme.spacing.xs};
    margin-bottom: 0;
  }

  /* Field labels sit below the section titles. */
  & ${FormLabel}:not(dialog *) {
    font: ${({ theme }) => theme.typography.caption.font};
    font-weight: ${({ theme }) => theme.fonts.weight.medium};
  }
`;

/** Number of problems on a tab or an entry. Red when one of them blocks saving. */
export const IssueCount = styled.span<{ $blocking: boolean }>`
  min-width: 1.1rem;
  padding: 0 ${({ theme }) => theme.spacing.xs};
  border-radius: ${({ theme }) => theme.radius.full};

  font: ${({ theme }) => theme.typography.small.font};
  color: ${({ theme, $blocking }) =>
    $blocking ? theme.colors.error.text : theme.colors.warning.text};
  text-align: center;

  background: ${({ theme, $blocking }) =>
    $blocking ? theme.colors.error.bg : theme.colors.warning.bg};
`;

/** Fits in the row's height. */
export const AddEntryForm = styled.form`
  display: flex;
  gap: ${({ theme }) => theme.spacing.sm};
  align-items: center;
`;

/** Address type next to its values. */
export const AddressRow = styled.div`
  display: grid;
  grid-template-columns: 7rem 1fr;
  gap: ${({ theme }) => theme.spacing.sm};
`;

/** Lets a select fill the rest of the add-entry form. */
export const AddEntryName = styled.div`
  flex: 1;
  min-width: 0;
`;

export const HelpSection = styled.section`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.sm};
  padding: ${({ theme }) => theme.spacing.sm};
`;

export const HelpItem = styled.div`
  display: flex;
  flex-direction: column;
  gap: 2px;
  align-items: flex-start;
`;

export const SpecBadgeRow = styled.div`
  display: flex;
  gap: ${({ theme }) => theme.spacing.sm};
  align-items: center;
  min-width: 0;

  & > ${Hint} {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
`;
