import type { ColumnDef } from "@tanstack/react-table";
import { IconEye, IconEyeOff } from "@tabler/icons-react";
import { useMemo, useState } from "react";

import {
  Badge,
  Button,
  CopyButton,
  DataTable,
  Icon,
  TableInset,
  ThemeSize,
  ThemeVariant,
} from "@/components";
import { formatDateTime } from "@/utils";

import {
  descriptionColumn,
  HistoryButton,
  modifiedColumn,
  nameColumn,
  ResourceToolbar,
  versionColumn,
} from "./ResourceTable";
import { sampleVariables, type SampleVariable } from "./sampleResources";
import { Mono, RowActions } from "./StorePages.styles";
import { matchesSearch, shortIdentity } from "./utils";
import { VersionLegend, VersionTimeline } from "./VersionTimeline";

export const VariablesPage = () => {
  const [search, setSearch] = useState("");
  const [type, setType] = useState("");
  const [revealed, setRevealed] = useState<Set<string>>(() => new Set());
  const rows = sampleVariables.filter(
    (variable) =>
      (!type || variable.type === type) &&
      matchesSearch(search, variable.name, variable.description, variable.type),
  );
  const columns = useMemo<ColumnDef<SampleVariable>[]>(
    () => [
      nameColumn(150),
      {
        accessorKey: "type",
        size: 90,
        header: "Type",
        cell: ({ row }) => (
          <Badge $variant={ThemeVariant.Accent}>{row.original.type}</Badge>
        ),
      },
      {
        accessorKey: "value",
        size: 120,
        header: "Value",
        enableSorting: false,
        cell: ({ row }) => (
          <Mono>
            {revealed.has(row.original.name) ? row.original.value : "********"}
          </Mono>
        ),
      },
      descriptionColumn(150),
      versionColumn(80),
      modifiedColumn(110),
      {
        accessorKey: "modified_by",
        size: 115,
        header: "Modified by",
        cell: ({ row }) => (
          <span title={row.original.modified_by}>
            {shortIdentity(row.original.modified_by)}
          </span>
        ),
      },
      {
        id: "actions",
        size: 115,
        header: "Actions",
        enableSorting: false,
        cell: ({ row }) => {
          const variable = row.original;
          const visible = revealed.has(variable.name);
          return (
            <RowActions>
              <HistoryButton row={row} />
              <Button
                type="button"
                $size={ThemeSize.Small}
                $ghost
                title={visible ? "Hide values" : "Reveal values"}
                aria-label={`${visible ? "Hide" : "Reveal"} values of ${variable.name}`}
                onClick={() =>
                  setRevealed((previous) => {
                    const next = new Set(previous);
                    if (next.has(variable.name)) next.delete(variable.name);
                    else next.add(variable.name);
                    return next;
                  })
                }
              >
                <Icon $icon={visible ? IconEyeOff : IconEye} />
              </Button>
              <CopyButton
                $size={ThemeSize.Small}
                $value={variable.value}
                title="Copy value"
                aria-label={`Copy value of ${variable.name}`}
              />
            </RowActions>
          );
        },
      },
    ],
    [revealed],
  );

  return (
    <>
      <ResourceToolbar
        noun="variables"
        type={type}
        types={[
          ...new Set(sampleVariables.map((variable) => variable.type)),
        ].sort()}
        onTypeChange={setType}
        search={search}
        onSearchChange={setSearch}
      >
        <VersionLegend states={["current", "previous"]} />
      </ResourceToolbar>
      <TableInset>
        <DataTable
          data={rows}
          columns={columns}
          label="Variables"
          getRowId={(variable) => variable.name}
          renderDetail={(variable) => (
            <VersionTimeline
              label={`Versions of ${variable.name}`}
              items={variable.versions.map((version) => ({
                version: version.version,
                current: version.current,
                state: version.current ? undefined : "previous",
                modifiedTitle: `Modified by ${version.created_by} at ${formatDateTime(version.created)}`,
                details: (
                  <Mono>
                    {revealed.has(variable.name) ? version.value : "********"}
                  </Mono>
                ),
              }))}
            />
          )}
          initialSorting={[{ id: "name", desc: false }]}
          emptyMessage="No variables match the filters"
        />
      </TableInset>
    </>
  );
};
