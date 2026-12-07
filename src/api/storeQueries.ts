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

/** Every component that reads the store uses these, so keys and caching match. */
export const storeQueries = {
  cacaoResources: (kind: CacaoResourceKind) =>
    queryOptions({
      queryKey: ["cacao", kind],
      queryFn: () => getCacaoResources(kind),
    }),
  cacaoResource: (kind: CacaoResourceKind, id: string) =>
    queryOptions({
      queryKey: ["cacao", kind, id],
      queryFn: () => getCacaoResource(kind, id),
      enabled: !!id,
    }),
  cacaoFieldMapping: (kind: CacaoResourceKind, id: string) =>
    queryOptions({
      queryKey: ["cacao", kind, id, "mapping"],
      queryFn: () => getCacaoFieldMapping(kind, id),
      enabled: !!id,
    }),
  secretBackend: () =>
    queryOptions({ queryKey: ["secret-backend"], queryFn: getSecretBackend }),
  secrets: () => queryOptions({ queryKey: ["secrets"], queryFn: getSecrets }),
  secretVersions: (secret: string) =>
    queryOptions({
      queryKey: ["secret", secret, "versions"],
      queryFn: () => getSecretVersions(secret),
    }),
  variables: () =>
    queryOptions({ queryKey: ["variables"], queryFn: getVariables }),
  variableVersions: (variable: string) =>
    queryOptions({
      queryKey: ["variable", variable, "versions"],
      queryFn: () => getVariableVersions(variable),
    }),
  mapping: (playbookId: string) =>
    queryOptions({
      queryKey: ["mapping", playbookId],
      queryFn: () => getPlaybookMapping(playbookId),
    }),
  resolveAll: () => ["resolve"] as const,
  resolve: (playbookId: string) =>
    queryOptions({
      queryKey: ["resolve", playbookId],
      queryFn: () => resolvePlaybook(playbookId),
    }),
};
