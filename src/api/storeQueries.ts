import { queryOptions } from "@tanstack/react-query";

import type { CacaoResourceKind } from "@/types";

import {
  getCacaoFieldMapping,
  getCacaoResource,
  getCacaoResources,
  getPlaybookMapping,
  getSecretBackend,
  getSecrets,
  getSecretVersions,
  getVariables,
  getVariableVersions,
  resolvePlaybook,
} from "./store";

const cacaoKeys = (kind: CacaoResourceKind) => ["cacao", kind] as const;
const resolveAll = () => ["resolve"] as const;

export const storeQueries = {
  cacaoKeys,
  cacaoResources: (kind: CacaoResourceKind) =>
    queryOptions({
      queryKey: [...cacaoKeys(kind), "list"],
      queryFn: ({ signal }) => getCacaoResources(kind, signal),
    }),
  cacaoResource: (kind: CacaoResourceKind, id: string) =>
    queryOptions({
      queryKey: [...cacaoKeys(kind), "detail", id],
      queryFn: ({ signal }) => getCacaoResource(kind, id, signal),
      enabled: !!id,
    }),
  cacaoFieldMapping: (kind: CacaoResourceKind, id: string) =>
    queryOptions({
      queryKey: [...cacaoKeys(kind), "mapping", id],
      queryFn: ({ signal }) => getCacaoFieldMapping(kind, id, signal),
      enabled: !!id,
    }),
  secretBackend: () =>
    queryOptions({
      queryKey: ["secrets", "backend"],
      queryFn: ({ signal }) => getSecretBackend(signal),
    }),
  secrets: () =>
    queryOptions({
      queryKey: ["secrets", "list"],
      queryFn: ({ signal }) => getSecrets(signal),
    }),
  secretVersions: (secret: string) =>
    queryOptions({
      queryKey: ["secrets", "versions", secret],
      queryFn: ({ signal }) => getSecretVersions(secret, signal),
      enabled: !!secret,
    }),
  variables: () =>
    queryOptions({
      queryKey: ["variables", "list"],
      queryFn: ({ signal }) => getVariables(signal),
    }),
  variableVersions: (variable: string) =>
    queryOptions({
      queryKey: ["variables", "versions", variable],
      queryFn: ({ signal }) => getVariableVersions(variable, signal),
      enabled: !!variable,
    }),
  mapping: (playbookId: string) =>
    queryOptions({
      queryKey: ["mapping", playbookId],
      queryFn: ({ signal }) => getPlaybookMapping(playbookId, signal),
      enabled: !!playbookId,
    }),
  resolveAll,
  resolve: (playbookId: string) =>
    queryOptions({
      queryKey: [...resolveAll(), playbookId],
      queryFn: ({ signal }) => resolvePlaybook(playbookId, signal),
      enabled: !!playbookId,
    }),
};
