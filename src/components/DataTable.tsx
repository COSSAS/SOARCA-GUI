import {
  IconArrowsSort,
  IconSortAscending,
  IconSortDescending,
} from "@tabler/icons-react";
import {
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from "@tanstack/react-table";
import { Fragment, useState, type MouseEvent, type ReactNode } from "react";
import styled from "styled-components";

import { ScrollArea } from "./ScrollArea";

export const TablePage = styled.section`
  display: flex;
  flex: 1;
  flex-direction: column;

  min-width: 0;
  min-height: 0;

  background-color: ${({ theme }) => theme.colors.background.primary};
`;

export const TableToolbar = styled.div`
  display: flex;
  flex-shrink: 0;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.spacing.md};
  align-items: center;
  justify-content: space-between;

  padding: ${({ theme }) => theme.spacing.lg};
`;

export const TableInset = styled.div`
  display: flex;
  flex: 1;
  flex-direction: column;

  min-width: 0;
  min-height: 0;
  padding: 0 ${({ theme }) => theme.spacing.lg}
    ${({ theme }) => theme.spacing.lg};
`;

const TableScrollArea = styled(ScrollArea)`
  --scroll-area-radius: calc(${({ theme }) => theme.radius.md} - 1px)
    calc(${({ theme }) => theme.radius.md} - 1px) 0 0;

  flex: 1 1 auto;

  width: 100%;
  min-height: 0;
  border: 1px solid ${({ theme }) => theme.colors.dataTable.border};
  border-bottom: 0;
  border-radius: ${({ theme }) => theme.radius.md}
    ${({ theme }) => theme.radius.md} 0 0;

  background: ${({ theme }) => theme.colors.dataTable.bodyBg};

  /* A size container, so the detail rows can use cqi units for the visible width. */
  > [data-radix-scroll-area-viewport] {
    container-type: inline-size;
  }
`;

const Grid = styled.table<{ $minWidth: number }>`
  table-layout: fixed;
  border-collapse: collapse;

  width: 100%;
  min-width: ${({ $minWidth }) => $minWidth}px;

  font: ${({ theme }) => theme.typography.caption.font};
  text-align: left;

  th,
  td {
    padding: ${({ theme }) => theme.spacing.sm};
    border-bottom: 1px solid ${({ theme }) => theme.colors.dataTable.border};
    white-space: nowrap;
  }

  th:first-child,
  td:first-child {
    padding-left: ${({ theme }) => theme.spacing.lg};
  }

  th:last-child,
  td:last-child {
    padding-right: ${({ theme }) => theme.spacing.lg};
  }

  th {
    position: sticky;
    z-index: 2;
    top: 0;

    border-bottom: 0;

    font: ${({ theme }) => theme.typography.caption.font};
    font-weight: ${({ theme }) => theme.fonts.weight.medium};
    color: ${({ theme }) => theme.colors.dataTable.headerText};

    background: ${({ theme }) => theme.colors.dataTable.headerBg};
    box-shadow: inset 0 -1px ${({ theme }) => theme.colors.dataTable.border};
  }

  td {
    overflow: hidden;
    color: ${({ theme }) => theme.colors.text.primary};
    text-overflow: ellipsis;
  }

  td > span {
    max-width: 100%;
  }

  tbody tr:not([data-detail]) {
    background: ${({ theme }) => theme.colors.background.primary};
  }

  tbody tr:not([data-detail]):hover {
    background: ${({ theme }) => theme.colors.dataTable.rowHoverBg};
  }

  tbody tr:not([data-detail]):hover td:first-child {
    box-shadow: inset 3px 0 ${({ theme }) => theme.colors.primary.main};
  }

  tr[data-clickable="true"] {
    cursor: pointer;
  }

  tr[data-clickable="true"]:focus-visible {
    outline: 2px solid ${({ theme }) => theme.colors.primary.main};
    outline-offset: -2px;
  }

  [data-actions="true"] {
    position: sticky;
    z-index: 1;
    right: 0;

    text-align: right;

    background: ${({ theme }) => theme.colors.background.primary};
  }

  th[data-actions="true"] {
    z-index: 3;
    background: ${({ theme }) => theme.colors.dataTable.headerBg};
  }

  tbody tr:hover [data-actions="true"] {
    background: ${({ theme }) => theme.colors.dataTable.rowHoverBg};
  }

  td[data-detail-cell] {
    overflow: visible;
    padding: 0;
    white-space: normal;
    background: ${({ theme }) => theme.colors.dataTable.detailBg};
  }
`;

const DetailBox = styled.div`
  position: sticky;
  left: 0;
  width: min(100%, 100cqi);
  padding: ${({ theme }) => `${theme.spacing.sm} ${theme.spacing.lg}`};
`;

const SortButton = styled.button`
  display: inline-flex;
  gap: ${({ theme }) => theme.spacing.xs};
  align-items: center;

  &:hover {
    color: ${({ theme }) => theme.colors.dataTable.headerHoverText};
  }

  &:focus-visible {
    outline: 2px solid ${({ theme }) => theme.colors.dataTable.headerHoverText};
    outline-offset: 3px;
  }
`;

const Footer = styled.div`
  flex-shrink: 0;

  padding: ${({ theme }) => `${theme.spacing.sm} ${theme.spacing.lg}`};
  border: 1px solid ${({ theme }) => theme.colors.dataTable.border};

  font: ${({ theme }) => theme.typography.caption.font};
  color: ${({ theme }) => theme.colors.text.secondary};

  background: ${({ theme }) => theme.colors.dataTable.footerBg};
`;

function shouldActivateRow({
  target,
  currentTarget,
}: MouseEvent<HTMLTableRowElement>) {
  if (
    target instanceof Element &&
    target.closest('button, a, input, select, textarea, label, [role="button"]')
  )
    return false;
  const selection = window.getSelection();
  return (
    !selection ||
    selection.isCollapsed ||
    !selection.getRangeAt(0).intersectsNode(currentTarget)
  );
}

export interface DataTableProps<T> {
  data: T[];
  columns: ColumnDef<T>[];
  label: string;
  emptyMessage: string;
  initialSorting?: SortingState;
  renderDetail?: (row: T) => ReactNode;
  /** Makes rows clickable, with Enter on a focused row doing the same. */
  onRowClick?: (row: T) => void;
  getRowId?: (row: T) => string;
  /** Below this width in pixels the table scrolls horizontally. */
  minWidth?: number;
}

export function DataTable<T>({
  data,
  columns,
  label,
  emptyMessage,
  initialSorting = [],
  renderDetail,
  onRowClick,
  getRowId,
  minWidth = 850,
}: DataTableProps<T>) {
  const [sorting, setSorting] = useState<SortingState>(initialSorting);
  // TanStack Table v8 returns mutable callbacks that React Compiler cannot memoize.
  // oxlint-disable-next-line react/incompatible-library
  const table = useReactTable({
    data,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getRowId,
    getRowCanExpand: () => !!renderDetail,
    autoResetExpanded: false,
  });
  const rows = table.getRowModel().rows;
  const visibleColumns = table.getVisibleLeafColumns();
  const totalSize = visibleColumns.reduce(
    (sum, column) => sum + column.getSize(),
    0,
  );

  return (
    <>
      <TableScrollArea scrollbarOutside>
        <Grid aria-label={label} $minWidth={minWidth}>
          <colgroup>
            {visibleColumns.map((column) => (
              <col
                key={column.id}
                style={
                  totalSize > 0
                    ? { width: `${(column.getSize() / totalSize) * 100}%` }
                    : undefined
                }
              />
            ))}
          </colgroup>
          <thead>
            {table.getHeaderGroups().map((group) => (
              <tr key={group.id}>
                {group.headers.map((header) => {
                  const sorted = header.column.getIsSorted();
                  const SortIcon =
                    sorted === "asc"
                      ? IconSortAscending
                      : sorted === "desc"
                        ? IconSortDescending
                        : IconArrowsSort;
                  return (
                    <th
                      key={header.id}
                      data-actions={header.column.id === "actions"}
                    >
                      {header.isPlaceholder ? null : header.column.getCanSort() ? (
                        <SortButton
                          type="button"
                          onClick={header.column.getToggleSortingHandler()}
                        >
                          {flexRender(
                            header.column.columnDef.header,
                            header.getContext(),
                          )}
                          <SortIcon size={14} />
                        </SortButton>
                      ) : (
                        flexRender(
                          header.column.columnDef.header,
                          header.getContext(),
                        )
                      )}
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody>
            {rows.map((row) => (
              <Fragment key={row.id}>
                <tr
                  data-clickable={!!onRowClick}
                  tabIndex={onRowClick ? 0 : undefined}
                  onClick={
                    onRowClick &&
                    ((event) => {
                      if (shouldActivateRow(event)) onRowClick(row.original);
                    })
                  }
                  onKeyDown={
                    onRowClick &&
                    ((e) => {
                      if (e.key === "Enter" && e.target === e.currentTarget)
                        onRowClick(row.original);
                    })
                  }
                >
                  {row.getVisibleCells().map((cell) => (
                    <td
                      key={cell.id}
                      data-actions={cell.column.id === "actions"}
                    >
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext(),
                      )}
                    </td>
                  ))}
                </tr>
                {renderDetail && row.getIsExpanded() && (
                  <tr data-detail>
                    <td data-detail-cell colSpan={row.getVisibleCells().length}>
                      <DetailBox>{renderDetail(row.original)}</DetailBox>
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </Grid>
      </TableScrollArea>
      <Footer>
        {rows.length === 0
          ? emptyMessage
          : `${rows.length} ${rows.length === 1 ? "result" : "results"}`}
      </Footer>
    </>
  );
}
