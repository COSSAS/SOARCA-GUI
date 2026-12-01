import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import {
  IconEye,
  IconEyeOff,
  IconPencil,
  IconPlus,
  IconRestore,
  IconTrash,
} from "@tabler/icons-react";
import React, { useCallback, useMemo, useState } from "react";
import toast from "react-hot-toast";
import styled from "styled-components";

import { deleteVariable, updateVariableValue } from "@/api/store";
import { storeQueries } from "@/api/storeQueries";
import { useAuth } from "@/auth/AuthContext";
import { RequirePermission } from "@/auth/AuthGate";
import { Permissions } from "@/auth/permissions";
import {
  Badge,
  Button,
  CenteredCardContent,
  ConfirmDialog,
  CopyButton,
  DataTable,
  HeaderActions,
  Icon,
  Notice,
  QueryError,
  Spinner,
  TableInset,
  ThemeSize,
  ThemeVariant,
} from "@/components";
import type { StoredVariable } from "@/types";
import { formatDateTime } from "@/utils";

import {
  descriptionColumn,
  HistoryButton,
  modifiedColumn,
  nameColumn,
  ResourceHistory,
  ResourceToolbar,
  versionColumn,
} from "./ResourceTable";
import { Mono, Muted, RowActions } from "./StorePages.styles";
import { VariableFormModal } from "./VariableFormModal";
import { matchesSearch, shortIdentity } from "./utils";
import { VersionLegend, VersionTimeline } from "./VersionTimeline";

const RevealButton = ({
  name,
  visible,
  onToggle,
}: {
  name: string;
  visible: boolean;
  onToggle: (name: string) => void;
}) => (
  <Button
    type="button"
    $size={ThemeSize.Small}
    $ghost
    title={visible ? "Hide values" : "Reveal values"}
    aria-label={`${visible ? "Hide" : "Reveal"} values of ${name}`}
    onClick={() => onToggle(name)}
  >
    <Icon $icon={visible ? IconEyeOff : IconEye} />
  </Button>
);

const VariableValue = ({
  value,
  visible,
  modified,
}: {
  value: string;
  visible: boolean;
  modified?: string;
}) => (
  <Mono
    title={visible ? [value, modified].filter(Boolean).join("\n") : undefined}
  >
    {visible ? value : "********"}
  </Mono>
);

const RestoreActions = styled(RowActions)`
  button:disabled {
    border-color: transparent;
  }
`;

const VariableHistory = ({
  variable,
  visible,
}: {
  variable: StoredVariable;
  visible: boolean;
}) => {
  const { can } = useAuth();
  const queryClient = useQueryClient();
  const query = useQuery(storeQueries.variableVersions(variable.name));
  const versions = (query.data ?? []).toSorted((a, b) => a.version - b.version);
  // Restoring writes the old value as a new version, so history stays intact.
  const restore = useMutation({
    mutationFn: (value: string) =>
      updateVariableValue(variable.name, variable.version, value),
    onSuccess: (saved) => {
      toast.success(`Restored as v${saved.version}`);
    },

    onSettled: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: storeQueries.variables().queryKey,
        }),
        queryClient.invalidateQueries({
          queryKey: storeQueries.resolveAll(),
        }),
        queryClient.invalidateQueries({
          queryKey: storeQueries.variableVersions(variable.name).queryKey,
        }),
      ]);
    },
  });

  return (
    <ResourceHistory
      query={query}
      empty={versions.length === 0}
      note={
        <>
          {restore.error && (
            <Notice
              variant={ThemeVariant.Error}
              message={`Could not restore the version. ${restore.error.message}`}
            />
          )}
          {variable.oldest_version > 1 && (
            <Muted>
              Versions before v{variable.oldest_version} are no longer kept.
            </Muted>
          )}
        </>
      }
    >
      <VersionTimeline
        label={`Versions of ${variable.name}`}
        items={versions.map((v) => {
          const modified = `Modified by ${v.created_by} at ${formatDateTime(v.created)}`;
          const blocked =
            v.value === variable.value
              ? "Already the current value"
              : restore.isPending
                ? "Restore in progress"
                : undefined;
          return {
            version: v.version,
            current: v.current,
            state: v.current ? undefined : "previous",
            modifiedTitle: modified,
            details: (
              <VariableValue
                value={v.value}
                visible={visible}
                modified={modified}
              />
            ),
            action:
              !v.current && can(Permissions.VariableWrite) ? (
                <RestoreActions title={blocked}>
                  <Button
                    $size={ThemeSize.Small}
                    $variant={ThemeVariant.Primary}
                    $ghost
                    title={blocked ?? "Restore version"}
                    aria-label={`Restore version ${v.version} of ${variable.name}`}
                    disabled={!!blocked}
                    onClick={() => restore.mutate(v.value)}
                  >
                    <Icon $icon={IconRestore} />
                  </Button>
                </RestoreActions>
              ) : undefined,
          };
        })}
      />
    </ResourceHistory>
  );
};

type Dialog = { kind: "create" } | { kind: "edit" | "delete"; name: string };

export const VariablesPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [type, setType] = useState("");
  const [dialog, setDialog] = useState<Dialog>();
  const [revealed, setRevealed] = useState<Set<string>>(() => new Set());
  const close = () => {
    setDialog(undefined);
    remove.reset();
  };
  const toggleReveal = useCallback((name: string) => {
    setRevealed((previous) => {
      const next = new Set(previous);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  }, []);

  const variables = useQuery(storeQueries.variables());
  const activeVariable =
    dialog && dialog.kind !== "create"
      ? variables.data?.find((v) => v.name === dialog.name)
      : undefined;

  const remove = useMutation({
    mutationFn: (name: string) => deleteVariable(name),
    onSuccess: (_, name) => {
      close();
      setRevealed((previous) => {
        const next = new Set(previous);
        next.delete(name);
        return next;
      });
      queryClient.removeQueries({
        queryKey: storeQueries.variableVersions(name).queryKey,
        exact: true,
      });
      toast.success("Variable deleted");
    },

    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({
          queryKey: storeQueries.variables().queryKey,
        }),
        queryClient.invalidateQueries({
          queryKey: storeQueries.resolveAll(),
        }),
      ]),
  });

  const types = [
    ...new Set([
      ...(variables.data ?? []).map((v) => v.type),
      ...(type ? [type] : []),
    ]),
  ].sort();
  const rows = (variables.data ?? []).filter(
    (v) =>
      (!type || v.type === type) &&
      matchesSearch(search, v.name, v.description, v.type),
  );

  const columns = useMemo<ColumnDef<StoredVariable>[]>(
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
          <VariableValue
            value={row.original.value}
            visible={revealed.has(row.original.name)}
          />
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
        size: 180,
        header: "Actions",
        enableSorting: false,
        cell: ({ row }) => {
          const v = row.original;
          return (
            <RowActions>
              <HistoryButton row={row} />
              <RevealButton
                name={v.name}
                visible={revealed.has(v.name)}
                onToggle={toggleReveal}
              />
              <CopyButton
                $size={ThemeSize.Small}
                $value={v.value}
                title="Copy value"
                aria-label={`Copy value of ${v.name}`}
              />
              <RequirePermission permission={Permissions.VariableWrite}>
                <Button
                  $size={ThemeSize.Small}
                  $variant={ThemeVariant.Primary}
                  $ghost
                  title="Edit"
                  aria-label={`Edit ${v.name}`}
                  onClick={() => setDialog({ kind: "edit", name: v.name })}
                >
                  <Icon $icon={IconPencil} />
                </Button>
                <Button
                  $size={ThemeSize.Small}
                  $variant={ThemeVariant.Error}
                  $ghost
                  title="Delete"
                  aria-label={`Delete ${v.name}`}
                  onClick={() => setDialog({ kind: "delete", name: v.name })}
                >
                  <Icon $icon={IconTrash} />
                </Button>
              </RequirePermission>
            </RowActions>
          );
        },
      },
    ],
    [revealed, toggleReveal],
  );

  if (variables.isLoading)
    return (
      <CenteredCardContent>
        <Spinner $size={ThemeSize.Medium} />
      </CenteredCardContent>
    );

  if (variables.isLoadingError)
    return (
      <CenteredCardContent>
        <QueryError query={variables} fallback="Could not load variables" />
      </CenteredCardContent>
    );

  return (
    <>
      <ResourceToolbar
        noun="variables"
        type={type}
        types={types}
        onTypeChange={setType}
        search={search}
        onSearchChange={setSearch}
      >
        <HeaderActions>
          <VersionLegend states={["current", "previous"]} />
          <RequirePermission permission={Permissions.VariableWrite}>
            <Button
              $variant={ThemeVariant.Primary}
              onClick={() => setDialog({ kind: "create" })}
            >
              <Icon $icon={IconPlus} />
              New
            </Button>
          </RequirePermission>
        </HeaderActions>
      </ResourceToolbar>
      <TableInset>
        <DataTable
          data={rows}
          columns={columns}
          label="Variables"
          getRowId={(variable) => variable.name}
          renderDetail={(variable) => (
            <VariableHistory
              variable={variable}
              visible={revealed.has(variable.name)}
            />
          )}
          initialSorting={[{ id: "name", desc: false }]}
          emptyMessage={
            type
              ? "No variables match the filters"
              : search.trim()
                ? `No variables match "${search.trim()}"`
                : "No variables stored"
          }
        />
      </TableInset>
      {dialog?.kind === "create" && <VariableFormModal onClose={close} />}
      {dialog?.kind === "edit" && activeVariable && (
        <VariableFormModal variable={activeVariable} onClose={close} />
      )}
      <ConfirmDialog
        $isOpen={dialog?.kind === "delete" && !!activeVariable}
        $title="Delete variable"
        $description={
          activeVariable &&
          `Delete '${activeVariable.name}' and its history? Playbooks that map it must be changed first.`
        }
        $confirmLabel="Delete"
        $confirmVariant={ThemeVariant.Error}
        $isPending={remove.isPending}
        // A 409 names the playbook mappings that still use the variable.
        $error={remove.error?.message}
        $onCancel={close}
        $onConfirm={() => activeVariable && remove.mutate(activeVariable.name)}
      />
    </>
  );
};
