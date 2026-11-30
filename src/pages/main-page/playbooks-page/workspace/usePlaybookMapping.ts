import { useQuery } from "@tanstack/react-query";

import { storeQueries } from "@/api/storeQueries";
import { getErrorFromApiResponse } from "@/api/utils";
import { useAuth } from "@/auth/AuthContext";
import { Permissions } from "@/auth/permissions";

import { mappingSources } from "@/api/mappingSources";

/**
 * The saved resource mapping of a playbook and what the user may do with it.
 * Without an id (a new playbook) there is nothing to load yet.
 */
export const usePlaybookMapping = (playbookId?: string) => {
  const { can } = useAuth();
  const canRead = can(Permissions.MappingRead);
  const canWrite = can(Permissions.MappingWrite);
  const query = useQuery({
    ...storeQueries.mapping(playbookId ?? ""),
    enabled: !!playbookId && canRead,
  });
  const error = query.isError
    ? getErrorFromApiResponse(query.error).message ||
      "Could not load stored resource mappings."
    : undefined;
  // Null once loaded means the playbook has no mapping yet.
  const loaded = !playbookId || query.data !== undefined;

  return {
    saved: mappingSources(query.data?.variables),
    version: query.data?.version ?? 0,
    canRead,
    canEdit: canRead && canWrite && loaded && !error,
    loading: !!playbookId && canRead && query.data === undefined && !error,
    error,
  };
};
