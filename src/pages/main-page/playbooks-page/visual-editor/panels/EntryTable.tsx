import { IconEye, IconPencil, IconPlus, IconTrash } from "@tabler/icons-react";
import { useState } from "react";
import styled from "styled-components";

import { ConfirmDialog, IconButton, ThemeVariant } from "@/components";

import {
  IssueCount,
  ListHeadingRow,
  NotSetText,
  SectionHeading,
  SectionTitle,
} from "./Panel.styles";
import { useEntryIssues } from "./panelForm";

const Table = styled.table<{ $actionSlots?: number }>`
  border-collapse: collapse;
  width: 100%;
  font: ${({ theme }) => theme.typography.caption.font};
  color: ${({ theme }) => theme.colors.text.primary};

  & th {
    padding-bottom: 2px;
    font: ${({ theme }) => theme.typography.small.font};
    color: ${({ theme }) => theme.colors.text.tertiary};
    text-align: left;
  }

  & td {
    height: ${({ theme }) => theme.control_height.sm};
  }

  & th,
  & td {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  /* Columns without a width share the space left and cut long text short. */
  & [data-fill] {
    max-width: 0;
  }

  & th + th,
  & td + td {
    padding-left: ${({ theme }) => theme.spacing.sm};
  }

  & th[data-separated],
  & td[data-separated] {
    padding-left: ${({ theme }) => theme.spacing.md};
  }

  /* Border-box, so a fixed width includes the cell's left padding. */
  & .actions {
    overflow: visible;
    width: 1%;
    min-width: ${({ theme, $actionSlots }) =>
      $actionSlots
        ? `calc(${theme.control_height.sm} * ${$actionSlots} + ${2 * ($actionSlots - 1)}px + ${theme.spacing.sm})`
        : "0"};
  }
`;

const Muted = styled.td`
  font: ${({ theme }) => theme.typography.small.font};
  color: ${({ theme }) => theme.colors.text.tertiary};
`;

const Code = styled.td`
  font-family: ${({ theme }) => theme.fonts.family.mono};
`;

const Actions = styled.div`
  display: flex;
  gap: 2px;
  align-items: center;
  justify-content: flex-end;
`;

const Empty = styled.div`
  display: flex;
  align-items: center;

  min-height: ${({ theme }) => theme.control_height.sm};

  font: ${({ theme }) => theme.typography.caption.font};
  color: ${({ theme }) => theme.colors.text.placeholder};
`;

export type EntryColumn<T> = {
  header: string;
  /** Fixed width, e.g. "3rem". Columns without one share the rest. */
  width?: string;
  /** "muted" for types and flags, "code" for commands and values. */
  look?: "muted" | "code";
  separate?: boolean;
  render: (row: T) => React.ReactNode;
};

type EntryTableProps<T> = {
  /** Id of the list's title, which names the table. */
  labelId: string;
  rows: T[];
  rowKey: (row: T) => string;
  columns: EntryColumn<T>[];
  actions: (row: T) => React.ReactNode;
  /**
   * Buttons to make room for in each row, so tables with the same columns line
   * up even when their rows have a different number of buttons.
   */
  actionSlots?: number;
};

/** The rows of a list in a side panel or modal, each with its buttons. */
export const EntryTable = <T,>({
  labelId,
  rows,
  rowKey,
  columns,
  actions,
  actionSlots,
}: EntryTableProps<T>) => {
  if (!rows.length) return <Empty aria-labelledby={labelId}>Not set</Empty>;
  const fillCount = columns.filter((column) => !column.width).length || 1;
  return (
    <Table aria-labelledby={labelId} $actionSlots={actionSlots}>
      <thead>
        <tr>
          {columns.map((column) => (
            <th
              key={column.header}
              scope="col"
              data-separated={column.separate || undefined}
              data-fill={!column.width || undefined}
              style={
                column.width
                  ? { width: column.width, minWidth: column.width }
                  : { width: `${100 / fillCount}%` }
              }
            >
              {column.header}
            </th>
          ))}
          <th className="actions" scope="col" aria-label="Actions" />
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={rowKey(row)}>
            {columns.map((column) => {
              const Cell =
                column.look === "muted"
                  ? Muted
                  : column.look === "code"
                    ? Code
                    : "td";
              const content = column.render(row);
              return (
                <Cell
                  key={column.header}
                  data-separated={column.separate || undefined}
                  data-fill={!column.width || undefined}
                  title={typeof content === "string" ? content : undefined}
                >
                  {content ?? <NotSetText>Not set</NotSetText>}
                </Cell>
              );
            })}
            <td className="actions">
              <Actions>{actions(row)}</Actions>
            </td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
};

type RowActionsProps = {
  /** What the row is, e.g. "variable __host__". */
  label: string;
  /** Path of the entry, to show the number of its problems. */
  issuesPath?: string;
  /** Opens the entry, to show it or to edit it. */
  onOpen?: () => void;
  /** The open button edits instead of shows. Defaults to whether the row can be removed. */
  editable?: boolean;
  /** Asks before it removes the row when `confirm` is set. */
  onRemove?: () => void;
  confirm?: { title: string; description: string };
  /** Buttons between open and remove. */
  children?: React.ReactNode;
};

export const RowActions: React.FC<RowActionsProps> = ({
  label,
  issuesPath,
  onOpen,
  onRemove,
  editable = !!onRemove,
  confirm,
  children,
}) => {
  const [confirming, setConfirming] = useState(false);
  const issues = useEntryIssues(issuesPath);
  const blocking = issues.some((issue) => issue.blocking);
  return (
    <>
      {issues.length > 0 && (
        <IssueCount $blocking={blocking}>{issues.length}</IssueCount>
      )}
      {onOpen && (
        <IconButton
          $icon={editable ? IconPencil : IconEye}
          $label={`${editable ? "Edit" : "Show"} ${label}`}
          // The save check focuses this button to lead the user to the problem.
          data-invalid={blocking || undefined}
          onClick={onOpen}
        />
      )}
      {children}
      {onRemove && (
        <IconButton
          $icon={IconTrash}
          $label={`Remove ${label}`}
          $variant={ThemeVariant.Error}
          onClick={() => (confirm ? setConfirming(true) : onRemove())}
        />
      )}
      {confirming && confirm && (
        <ConfirmDialog
          $isOpen
          $title={confirm.title}
          $description={confirm.description}
          $confirmLabel="Remove"
          $cancelLabel="Cancel"
          $confirmVariant={ThemeVariant.Error}
          $onCancel={() => setConfirming(false)}
          $onConfirm={() => {
            setConfirming(false);
            onRemove?.();
          }}
        />
      )}
    </>
  );
};

/** A list's title with its add button. The row is as tall with or without the button. */
export const ListHeading = ({
  id,
  children,
  extra,
  actions,
  itemLabel,
  onNew,
}: {
  /** Id of the title, to name the list below it. */
  id?: string;
  children: React.ReactNode;
  /** Info icon or other controls after the title. */
  extra?: React.ReactNode;
  actions?: React.ReactNode;
  /** What the add button adds, e.g. "variable". */
  itemLabel: string;
  /** Leave out to hide the add button. */
  onNew?: () => void;
}) => (
  <ListHeadingRow>
    <SectionHeading>
      <SectionTitle id={id}>{children}</SectionTitle>
      {extra}
    </SectionHeading>
    {(actions || onNew) && (
      <SectionHeading>
        {actions}
        {onNew && (
          <IconButton
            $icon={IconPlus}
            $label={`New ${itemLabel}`}
            onClick={onNew}
          />
        )}
      </SectionHeading>
    )}
  </ListHeadingRow>
);
