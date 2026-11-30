import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import toast from "react-hot-toast";
import styled from "styled-components";

import { deletePlaybookMapping, savePlaybookMapping } from "@/api/store";
import { storeQueries } from "@/api/storeQueries";
import { formatErrorForToast } from "@/api/utils";
import { useAuth } from "@/auth/AuthContext";
import { Permissions } from "@/auth/permissions";
import { getExternalVariables } from "@/cacaoResources";
import {
  Badge,
  Button,
  Input,
  QueryError,
  ReferenceStatusBadge,
  SearchSelect,
  Spinner,
  STATUS_LABELS,
  ThemeSize,
  ThemeVariant,
} from "@/components";
import type {
  MappingSource,
  Playbook,
  PlaybookMapping as Mapping,
  ResolvedVariable,
} from "@/types";

import { Hint, SectionTitle } from "../visual-editor/panels/Panel.styles";

const MappingList = styled.ul`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.md};
  list-style: none;
`;

const MappingItem = styled.li`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.xs};

  padding: ${({ theme }) => theme.spacing.sm};
  border: 1px solid ${({ theme }) => theme.colors.border.light};
  border-radius: ${({ theme }) => theme.radius.md};
`;

const ItemHeader = styled.div`
  display: flex;
  gap: ${({ theme }) => theme.spacing.sm};
  align-items: center;
  justify-content: space-between;

  font: ${({ theme }) => theme.typography.bodyMedium.font};
  overflow-wrap: anywhere;
`;

const SourceRow = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) 5.5rem;
  gap: ${({ theme }) => theme.spacing.xs};
`;

const Actions = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.spacing.sm};
  margin-top: ${({ theme }) => theme.spacing.md};
`;

type Draft = Record<string, { source: string; version: string }>;

const isValidVersion = (version: string) =>
  version === "" || /^[1-9]\d*$/.test(version);

// Select values look like `secret:jira-token` or `variable:fw-api-user`.
const toDraft = (mapping: Mapping | null | undefined): Draft =>
  Object.fromEntries(
    Object.entries(mapping?.variables ?? {}).map(([ref, s]) => [
      ref,
      {
        source: "secret" in s ? `secret:${s.secret}` : `variable:${s.variable}`,
        version: s.version ? String(s.version) : "",
      },
    ]),
  );

const fromDraft = (
  draft: Draft,
  allowedKeys: Set<string>,
): Record<string, MappingSource> =>
  Object.fromEntries(
    Object.entries(draft)
      .filter(([ref, d]) => allowedKeys.has(ref) && d.source)
      .map(([ref, d]) => {
        const [kind, ...rest] = d.source.split(":");
        const name = rest.join(":");
        const pinned =
          d.version && isValidVersion(d.version)
            ? { version: Number(d.version) }
            : {};
        const source: MappingSource =
          kind === "secret"
            ? { secret: name, ...pinned }
            : { variable: name, ...pinned };
        return [ref, source];
      }),
  );

const sameSource = (a: MappingSource, b: MappingSource) => {
  if ("secret" in a && "secret" in b)
    return a.secret === b.secret && a.version === b.version;
  if ("variable" in a && "variable" in b)
    return a.variable === b.variable && a.version === b.version;
  return false;
};

const sameMapping = (
  a: Record<string, MappingSource>,
  b: Record<string, MappingSource>,
) => {
  const keysA = Object.keys(a);
  if (keysA.length !== Object.keys(b).length) return false;
  return keysA.every(
    (key) => Object.hasOwn(b, key) && sameSource(a[key], b[key]),
  );
};

const StatusBadge = ({ resolved }: { resolved?: ResolvedVariable }) =>
  resolved ? (
    <ReferenceStatusBadge status={resolved.status}>
      {STATUS_LABELS[resolved.status]}
      {resolved.version ? ` v${resolved.version}` : ""}
    </ReferenceStatusBadge>
  ) : (
    <Badge $variant={ThemeVariant.Primary} title="Asked for at run time">
      At run time
    </Badge>
  );

const MappingForm = ({
  playbook,
  mapping,
}: {
  playbook: Playbook;
  mapping: Mapping | null;
}) => {
  const { can } = useAuth();
  const queryClient = useQueryClient();
  const canWrite = can(Permissions.MappingWrite);
  const [draft, setDraft] = useState<Draft | null>(null);
  const current = draft ?? toDraft(mapping);

  const externals = getExternalVariables(playbook);
  const externalKeys = new Set(externals.map(([ref]) => ref));
  const secrets = useQuery({
    ...storeQueries.secrets(),
    enabled: can(Permissions.SecretRead),
  });
  const variables = useQuery({
    ...storeQueries.variables(),
    enabled: can(Permissions.VariableRead),
  });
  const resolve = useQuery(storeQueries.resolve(playbook.id));
  const resolved = new Map(
    (resolve.data?.variables ?? []).map((v) => [v.ref, v]),
  );

  const nextVariables = fromDraft(current, externalKeys);
  const changed = !sameMapping(nextVariables, mapping?.variables ?? {});
  const hasInvalidVersion = externals.some(([ref]) => {
    const entry = current[ref];
    return !!entry?.source && !isValidVersion(entry.version);
  });

  const save = useMutation({
    mutationFn: async (): Promise<Mapping | null> => {
      if (Object.keys(nextVariables).length === 0) {
        if (mapping) await deletePlaybookMapping(playbook.id);
        return null;
      }
      return savePlaybookMapping(
        playbook.id,
        mapping?.version ?? 0,
        nextVariables,
      );
    },
    onSuccess: (saved) => {
      queryClient.setQueryData(
        storeQueries.mapping(playbook.id).queryKey,
        saved,
      );
      setDraft(null);
      toast.success("Mapping saved");
    },
    onError: (err: Error) =>
      toast.error(formatErrorForToast(err, "Could not save the mapping")),
    onSettled: () => {
      void queryClient.invalidateQueries({
        queryKey: storeQueries.mapping(playbook.id).queryKey,
      });
      void queryClient.invalidateQueries({
        queryKey: storeQueries.resolve(playbook.id).queryKey,
      });
    },
  });

  const update = (ref: string, patch: Partial<Draft[string]>) =>
    setDraft((prev) => {
      const base = prev ?? toDraft(mapping);
      return {
        ...base,
        [ref]: { ...(base[ref] ?? { source: "", version: "" }), ...patch },
      };
    });

  const optionsFor = (type: string) => [
    ...(secrets.data ?? [])
      .filter((s) => s.kind !== "invalid")
      .map((s) => ({ value: `secret:${s.name}`, label: `Secret: ${s.name}` })),
    ...(variables.data ?? []).map((v) => ({
      value: `variable:${v.name}`,
      label: `Variable: ${v.name} (${v.type})`,
      disabled: v.type !== type,
    })),
  ];

  return (
    <>
      <Hint>
        Take external variables from a stored secret or variable instead of
        typing them at every run. Leave the version empty to always use the
        latest one.
      </Hint>
      <MappingList>
        {externals.map(([ref, variable]) => {
          const entry = current[ref];
          const versionError =
            !!entry?.source && !isValidVersion(entry.version);
          return (
            <MappingItem key={ref}>
              <ItemHeader>
                <span>
                  {ref} <Hint as="span">{variable.type}</Hint>
                </span>
                <StatusBadge resolved={resolved.get(ref)} />
              </ItemHeader>
              <SourceRow>
                <SearchSelect
                  $size={ThemeSize.Small}
                  $ariaLabel={`Source for ${ref}`}
                  $value={entry?.source || undefined}
                  $onChange={(source) =>
                    update(ref, { source: source ?? "", version: "" })
                  }
                  $placeholder="Ask at run time"
                  $options={optionsFor(variable.type)}
                  $loading={secrets.isLoading || variables.isLoading}
                  $disabled={!canWrite || save.isPending}
                  $clearable={canWrite && !save.isPending}
                />
                <Input
                  $size={ThemeSize.Small}
                  type="number"
                  min={1}
                  step={1}
                  placeholder="latest"
                  aria-label={`Pinned version for ${ref}`}
                  value={entry?.version ?? ""}
                  $hasError={versionError}
                  onChange={(e) => update(ref, { version: e.target.value })}
                  disabled={!canWrite || save.isPending || !entry?.source}
                />
              </SourceRow>
            </MappingItem>
          );
        })}
      </MappingList>
      {canWrite && (
        <Actions>
          <Button
            $size={ThemeSize.Small}
            $variant={ThemeVariant.Primary}
            disabled={!changed || hasInvalidVersion || save.isPending}
            onClick={() => save.mutate()}
          >
            Save mapping
          </Button>
          <Button
            $size={ThemeSize.Small}
            $variant={ThemeVariant.Primary}
            $ghost
            disabled={(!changed && !hasInvalidVersion) || save.isPending}
            onClick={() => setDraft(null)}
          >
            Undo changes
          </Button>
        </Actions>
      )}
    </>
  );
};

/** Links the external playbook variables to stored secrets and variables. */
export const PlaybookMappingPanel = ({ playbook }: { playbook: Playbook }) => {
  const mappingQuery = useQuery(storeQueries.mapping(playbook.id));

  return (
    <div>
      <SectionTitle>External variables</SectionTitle>
      {mappingQuery.isLoading ? (
        <Spinner />
      ) : mappingQuery.isLoadingError ? (
        <QueryError
          query={mappingQuery}
          fallback="Could not load the mapping"
        />
      ) : (
        <MappingForm
          key={playbook.id}
          playbook={playbook}
          mapping={mappingQuery.data ?? null}
        />
      )}
    </div>
  );
};
