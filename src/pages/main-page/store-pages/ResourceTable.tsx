import type { UseQueryResult } from "@tanstack/react-query";
import type { ColumnDef, Row } from "@tanstack/react-table";
import { IconHistory } from "@tabler/icons-react";
import type { PropsWithChildren, ReactNode } from "react";
import styled from "styled-components";

import {
  Button,
  HeaderActions,
  Icon,
  Input,
  QueryError,
  SearchSelect,
  Spinner,
  TableToolbar,
  Text,
  ThemeSize,
  ThemeVariant,
} from "@/components";

import { HistoryLoading, Muted, TableText } from "./StorePages.styles";
import { formatStoreDate } from "./utils";

// Shared parts of the Secrets, Variables and CACAO Resource tabs.

export type ResourceSummary = {
  name: string;
  description: string;
  version: number;
  oldest_version: number;
  modified: string;
};

type QueryLike = Pick<
  UseQueryResult<unknown, Error>,
  "isLoading" | "isLoadingError" | "isFetching" | "error" | "refetch"
>;

const FilterSelectSlot = styled.div`
  width: 11rem;
  max-width: 100%;
`;

export function ResourceToolbar({
  noun,
  type,
  types,
  onTypeChange,
  search,
  onSearchChange,
  children,
}: PropsWithChildren<{
  /** Plural, for example `secrets`. */
  noun: string;
  type: string;
  types: string[];
  onTypeChange: (type: string) => void;
  search: string;
  onSearchChange: (search: string) => void;
}>) {
  return (
    <TableToolbar>
      <HeaderActions>
        <FilterSelectSlot>
          <SearchSelect
            $ariaLabel={`Filter ${noun} by type`}
            $value={type || undefined}
            $onChange={(next) => onTypeChange(next ?? "")}
            $placeholder="All types"
            $options={types.map((value) => ({ value, label: value }))}
          />
        </FilterSelectSlot>
        <Input
          type="search"
          placeholder={`Search ${noun}`}
          aria-label={`Search ${noun}`}
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
        />
      </HeaderActions>
      {children}
    </TableToolbar>
  );
}

/** The expanded history of a row, with its loading, error and empty states. */
export function ResourceHistory({
  query,
  empty,
  note,
  children,
}: PropsWithChildren<{
  query: QueryLike;
  empty: boolean;
  /** Shown above the versions once they are loaded. */
  note?: ReactNode;
}>) {
  if (query.isLoading)
    return (
      <HistoryLoading>
        <Spinner $size={ThemeSize.Small} />
      </HistoryLoading>
    );

  if (query.isLoadingError)
    return <QueryError query={query} fallback="Could not load the versions" />;

  if (empty) return <Text>No versions available.</Text>;

  return (
    <section>
      {note}
      {children}
    </section>
  );
}

/** Toggles the history row. Hidden when only one version is kept unless `alwaysShow` is set. */
export function HistoryButton<T extends ResourceSummary>({
  row,
  alwaysShow = false,
}: {
  row: Row<T>;
  alwaysShow?: boolean;
}) {
  const { name, version, oldest_version } = row.original;
  if (!alwaysShow && version <= oldest_version) return null;
  return (
    <Button
      $size={ThemeSize.Small}
      $variant={ThemeVariant.Primary}
      $ghost
      title="View history"
      aria-label={`View history of ${name}`}
      onClick={() => row.toggleExpanded()}
    >
      <Icon $icon={IconHistory} />
    </Button>
  );
}

const asResource = <T,>(row: T) => row as ResourceSummary;

export function nameColumn<T>(
  size: number,
  getResource: (row: T) => ResourceSummary = asResource,
): ColumnDef<T> {
  return {
    id: "name",
    accessorFn: (r) => getResource(r).name,
    size,
    header: "Name",
    cell: ({ row }) => {
      const { name } = getResource(row.original);
      return <TableText title={name}>{name}</TableText>;
    },
  };
}

export function descriptionColumn<T>(
  size: number,
  getResource: (row: T) => ResourceSummary = asResource,
): ColumnDef<T> {
  return {
    id: "description",
    accessorFn: (r) => getResource(r).description,
    size,
    header: "Description",
    cell: ({ row }) => {
      const { description } = getResource(row.original);
      return description ? (
        <TableText title={description}>{description}</TableText>
      ) : (
        <Muted>No description</Muted>
      );
    },
  };
}

export function versionColumn<T>(
  size: number,
  getResource: (row: T) => ResourceSummary = asResource,
): ColumnDef<T> {
  return {
    id: "version",
    accessorFn: (r) => getResource(r).version,
    size,
    header: "Version",
    cell: ({ row }) => `v${getResource(row.original).version}`,
  };
}

export function modifiedColumn<T>(
  size: number,
  getResource: (row: T) => ResourceSummary = asResource,
): ColumnDef<T> {
  return {
    id: "modified",
    accessorFn: (r) => getResource(r).modified,
    size,
    header: "Modified",
    cell: ({ row }) => formatStoreDate(getResource(row.original).modified),
  };
}
