import type { ColumnDef } from "@tanstack/react-table";
import { useMemo, useState } from "react";

import { Badge, DataTable, TableInset, ThemeVariant } from "@/components";
import { formatDateTime } from "@/utils";

import {
  descriptionColumn,
  HistoryButton,
  modifiedColumn,
  nameColumn,
  ResourceToolbar,
  versionColumn,
} from "./ResourceTable";
import { sampleSecrets, type SampleSecret } from "./sampleResources";
import { RowActions } from "./StorePages.styles";
import { matchesSearch } from "./utils";
import { VersionLegend, VersionTimeline } from "./VersionTimeline";

export const SecretsPage = () => {
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState("");
  const rows = sampleSecrets.filter(
    (secret) =>
      (!kind || secret.kind === kind) &&
      matchesSearch(search, secret.name, secret.description),
  );
  const columns = useMemo<ColumnDef<SampleSecret>[]>(
    () => [
      nameColumn(160),
      {
        accessorKey: "kind",
        size: 120,
        header: "Type",
        cell: ({ row }) => (
          <Badge
            $variant={
              row.original.kind === "invalid"
                ? ThemeVariant.Error
                : ThemeVariant.Accent
            }
            title={
              row.original.kind === "invalid"
                ? "Example of an unreadable secret."
                : undefined
            }
          >
            {row.original.kind}
          </Badge>
        ),
      },
      descriptionColumn(180),
      versionColumn(90),
      modifiedColumn(120),
      {
        id: "actions",
        size: 90,
        header: "Actions",
        enableSorting: false,
        cell: ({ row }) => (
          <RowActions>
            <HistoryButton row={row} alwaysShow />
          </RowActions>
        ),
      },
    ],
    [],
  );

  return (
    <>
      <ResourceToolbar
        noun="secrets"
        type={kind}
        types={[...new Set(sampleSecrets.map((secret) => secret.kind))]}
        onTypeChange={setKind}
        search={search}
        onSearchChange={setSearch}
      >
        <VersionLegend
          states={["current", "previous", "deleted", "destroyed"]}
        />
      </ResourceToolbar>
      <TableInset>
        <DataTable
          data={rows}
          columns={columns}
          label="Secrets"
          getRowId={(secret) => secret.name}
          renderDetail={(secret) => (
            <VersionTimeline
              label={`Versions of ${secret.name}`}
              items={secret.versions.map((version) => ({
                version: version.version,
                current: version.current,
                state: version.destroyed
                  ? "destroyed"
                  : version.deleted
                    ? "deleted"
                    : version.current
                      ? undefined
                      : "previous",
                modifiedTitle: version.deleted
                  ? `Created at ${formatDateTime(version.created)}\nDeleted at ${formatDateTime(version.deleted)}`
                  : `Created at ${formatDateTime(version.created)}`,
              }))}
            />
          )}
          initialSorting={[{ id: "name", desc: false }]}
          emptyMessage="No secrets match the filters"
        />
      </TableInset>
    </>
  );
};
