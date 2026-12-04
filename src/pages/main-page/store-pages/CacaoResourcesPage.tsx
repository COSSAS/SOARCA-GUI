import type { ColumnDef } from "@tanstack/react-table";
import { IconEye } from "@tabler/icons-react";
import { useMemo, useState } from "react";

import {
  Badge,
  Button,
  DataTable,
  Icon,
  TableInset,
  ThemeSize,
  ThemeVariant,
} from "@/components";
import type { CacaoResource, CacaoResourceKind } from "@/types";

import { CacaoResourcePreview } from "./CacaoResourceModal";
import {
  descriptionColumn,
  modifiedColumn,
  nameColumn,
  ResourceToolbar,
  versionColumn,
} from "./ResourceTable";
import { sampleCacaoResources, sampleFieldMappings } from "./sampleResources";
import { RowActions } from "./StorePages.styles";
import { matchesSearch, shortIdentity } from "./utils";

type Row = CacaoResource & { name: string; description: string };

export const CacaoResourcesPage = ({ kind }: { kind: CacaoResourceKind }) => {
  const [search, setSearch] = useState("");
  const [type, setType] = useState("");
  const [selectedId, setSelectedId] = useState<string>();
  const resources = sampleCacaoResources[kind];
  const selected = resources.find(
    (resource) => resource.object.id === selectedId,
  );
  const noun = kind === "target" ? "targets" : "authentication";
  const rows: Row[] = resources
    .map((resource) => ({
      ...resource,
      name: resource.object.name || resource.object.id,
      description: resource.object.description ?? "",
    }))
    .filter(
      (resource) =>
        (!type || resource.object.type === type) &&
        matchesSearch(
          search,
          resource.name,
          resource.object.id,
          resource.object.type,
          resource.description,
        ),
    );
  const columns = useMemo<ColumnDef<Row>[]>(
    () => [
      nameColumn(130),
      {
        id: "type",
        header: "Type",
        size: 120,
        accessorFn: (item) => item.object.type,
        cell: ({ row }) => (
          <Badge $variant={ThemeVariant.Accent}>
            {row.original.object.type}
          </Badge>
        ),
      },
      descriptionColumn(200),
      versionColumn(80),
      modifiedColumn(110),
      {
        id: "modified_by",
        header: "Modified by",
        size: 115,
        accessorFn: (item) => item.modified_by,
        cell: ({ row }) => (
          <span title={row.original.modified_by}>
            {shortIdentity(row.original.modified_by)}
          </span>
        ),
      },
      {
        id: "actions",
        header: "Actions",
        size: 70,
        enableSorting: false,
        cell: ({ row }) => (
          <RowActions>
            <Button
              $size={ThemeSize.Small}
              $ghost
              title="Show"
              aria-label={`Show ${row.original.name}`}
              onClick={() => setSelectedId(row.original.object.id)}
            >
              <Icon $icon={IconEye} />
            </Button>
          </RowActions>
        ),
      },
    ],
    [],
  );

  return (
    <>
      <ResourceToolbar
        noun={noun}
        type={type}
        types={[
          ...new Set(resources.map((resource) => resource.object.type)),
        ].sort()}
        onTypeChange={setType}
        search={search}
        onSearchChange={setSearch}
      />
      <TableInset>
        <DataTable
          data={rows}
          columns={columns}
          label={kind === "target" ? "Targets" : "Authentication"}
          getRowId={(resource) => resource.object.id}
          initialSorting={[{ id: "name", desc: false }]}
          emptyMessage={`No ${noun} match the filters`}
        />
      </TableInset>
      {selected && (
        <CacaoResourcePreview
          kind={kind}
          resource={selected}
          mapping={sampleFieldMappings[selected.object.id] ?? null}
          authentications={sampleCacaoResources["authentication-info"]}
          onClose={() => setSelectedId(undefined)}
        />
      )}
    </>
  );
};
