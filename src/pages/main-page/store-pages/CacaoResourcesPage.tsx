import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { IconEye, IconPencil, IconPlus, IconTrash } from "@tabler/icons-react";
import { useMemo, useState } from "react";
import toast from "react-hot-toast";

import { deleteCacaoResource } from "@/api/store";
import { storeQueries } from "@/api/storeQueries";
import { formatErrorForToast } from "@/api/utils";
import { useAuth } from "@/auth/AuthContext";
import { Permissions } from "@/auth/permissions";
import {
  Badge,
  Button,
  CenteredCardContent,
  ConfirmDialog,
  DataTable,
  HeaderActions,
  Icon,
  QueryError,
  Spinner,
  TableInset,
  ThemeSize,
  ThemeVariant,
} from "@/components";
import type { CacaoResource, CacaoResourceKind } from "@/types";

import { CacaoResourceModal } from "./CacaoResourceModal";
import {
  descriptionColumn,
  modifiedColumn,
  nameColumn,
  ResourceToolbar,
  versionColumn,
  type ResourceSummary,
} from "./ResourceTable";
import { RowActions } from "./StorePages.styles";
import { matchesSearch, shortIdentity } from "./utils";

const resourceName = (resource: CacaoResource) =>
  resource.object.name || resource.object.id;

const toSummary = (resource: CacaoResource): ResourceSummary => ({
  name: resourceName(resource),
  description: resource.object.description ?? "",
  version: resource.version,
  oldest_version: resource.version,
  modified: resource.modified,
});

type Dialog =
  | { kind: "create" }
  | { kind: "view" | "edit" | "delete"; id: string };

export const CacaoResourcesPage = ({ kind }: { kind: CacaoResourceKind }) => {
  const { can } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [type, setType] = useState("");
  const [dialog, setDialog] = useState<Dialog>();
  const close = () => setDialog(undefined);
  const noun = kind === "target" ? "targets" : "authentication";
  const label = kind === "target" ? "Targets" : "Authentication";
  const writePermission =
    kind === "target"
      ? Permissions.TargetWrite
      : Permissions.AuthenticationInfoWrite;
  const canWrite = can(writePermission);
  const canEdit = canWrite || can(Permissions.MappingWrite);
  const query = useQuery(storeQueries.cacaoResources(kind));
  const activeResource =
    dialog && dialog.kind !== "create"
      ? query.data?.find((item) => item.object.id === dialog.id)
      : undefined;
  const remove = useMutation({
    mutationFn: (id: string) => deleteCacaoResource(kind, id),
    onSuccess: (_, id) => {
      close();
      queryClient.removeQueries({
        queryKey: storeQueries.cacaoFieldMapping(kind, id).queryKey,
        exact: true,
      });
      toast.success(
        `${kind === "target" ? "Target" : "Authentication"} deleted`,
      );
    },
    onError: (error: Error) =>
      toast.error(formatErrorForToast(error, "Could not delete the resource"), {
        duration: 8000,
      }),
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({
          queryKey: storeQueries.cacaoResources(kind).queryKey,
        }),
        queryClient.invalidateQueries({
          queryKey: storeQueries.resolveAll(),
        }),
      ]),
  });
  const types = [
    ...new Set([
      ...(query.data ?? []).map((item) => item.object.type),
      ...(type ? [type] : []),
    ]),
  ].sort();
  const rows = (query.data ?? []).filter(
    (item) =>
      (!type || item.object.type === type) &&
      matchesSearch(
        search,
        resourceName(item),
        item.object.id,
        item.object.type,
        item.object.description ?? "",
      ),
  );
  const columns = useMemo<ColumnDef<CacaoResource>[]>(
    () => [
      nameColumn(130, toSummary),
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
      descriptionColumn(200, toSummary),
      versionColumn(80, toSummary),
      modifiedColumn(110, toSummary),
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
        size: 160,
        enableSorting: false,
        cell: ({ row }) => {
          const resource = row.original;
          const name = resourceName(resource);
          return (
            <RowActions>
              <Button
                $size={ThemeSize.Small}
                $ghost
                title="Show"
                aria-label={`Show ${name}`}
                onClick={() =>
                  setDialog({ kind: "view", id: resource.object.id })
                }
              >
                <Icon $icon={IconEye} />
              </Button>
              {canEdit && (
                <Button
                  $size={ThemeSize.Small}
                  $ghost
                  title="Edit"
                  aria-label={`Edit ${name}`}
                  onClick={() =>
                    setDialog({ kind: "edit", id: resource.object.id })
                  }
                >
                  <Icon $icon={IconPencil} />
                </Button>
              )}
              {canWrite && (
                <Button
                  $size={ThemeSize.Small}
                  $variant={ThemeVariant.Error}
                  $ghost
                  title="Delete"
                  aria-label={`Delete ${name}`}
                  onClick={() =>
                    setDialog({ kind: "delete", id: resource.object.id })
                  }
                >
                  <Icon $icon={IconTrash} />
                </Button>
              )}
            </RowActions>
          );
        },
      },
    ],
    [canEdit, canWrite],
  );

  if (query.isLoading) return <Spinner $size={ThemeSize.Medium} />;

  if (query.isLoadingError)
    return (
      <CenteredCardContent>
        <QueryError query={query} fallback={`Could not load ${noun}`} />
      </CenteredCardContent>
    );

  return (
    <>
      <ResourceToolbar
        noun={noun}
        type={type}
        types={types}
        onTypeChange={setType}
        search={search}
        onSearchChange={setSearch}
      >
        <HeaderActions>
          {canWrite && (
            <Button
              $variant={ThemeVariant.Primary}
              onClick={() => setDialog({ kind: "create" })}
            >
              <Icon $icon={IconPlus} /> New
            </Button>
          )}
        </HeaderActions>
      </ResourceToolbar>
      <TableInset>
        <DataTable
          data={rows}
          columns={columns}
          label={label}
          getRowId={(resource) => resource.object.id}
          initialSorting={[{ id: "name", desc: false }]}
          emptyMessage={
            type
              ? `No ${noun} match the filters`
              : search.trim()
                ? `No ${noun} match "${search.trim()}"`
                : `No ${noun} stored`
          }
        />
      </TableInset>
      {(dialog?.kind === "create" ||
        ((dialog?.kind === "edit" || dialog?.kind === "view") &&
          activeResource)) && (
        <CacaoResourceModal
          kind={kind}
          resource={activeResource}
          readOnly={dialog.kind === "view"}
          onClose={close}
        />
      )}
      <ConfirmDialog
        $isOpen={dialog?.kind === "delete" && !!activeResource}
        $title={`Delete ${kind === "target" ? "target" : "authentication"}`}
        $description={
          activeResource &&
          `Delete '${resourceName(activeResource)}' and its history? ${
            kind === "target"
              ? "Referencing playbooks must be changed first."
              : "Referencing playbooks and targets must be changed first."
          }`
        }
        $confirmLabel="Delete"
        $confirmVariant={ThemeVariant.Error}
        $isPending={remove.isPending}
        $onCancel={close}
        $onConfirm={() =>
          activeResource && remove.mutate(activeResource.object.id)
        }
      />
    </>
  );
};
