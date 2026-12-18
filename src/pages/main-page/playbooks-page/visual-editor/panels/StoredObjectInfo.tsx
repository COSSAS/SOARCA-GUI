import { useQuery } from "@tanstack/react-query";

import { storeQueries } from "@/api/storeQueries";
import { ApiError } from "@/api/utils";
import { useAuth } from "@/auth/AuthContext";
import { Permissions, STORED_RESOURCES_AVAILABLE } from "@/auth/permissions";
import { Link, Notice, QueryError, ThemeVariant } from "@/components";
import type { CacaoResourceKind } from "@/types";
import { PATHS } from "@/utils";

/** Says when an entry is a copy of a stored resource, which SOARCA uses instead when it runs. */
export const StoredObjectInfo = ({
  kind,
  id,
}: {
  kind: CacaoResourceKind;
  id: string;
}) => {
  const { can } = useAuth();
  const canRead =
    STORED_RESOURCES_AVAILABLE &&
    can(
      kind === "target"
        ? Permissions.TargetRead
        : Permissions.AuthenticationInfoRead,
    );
  const query = useQuery({
    ...storeQueries.cacaoResource(kind, id),
    enabled: !!id && canRead,
    retry: false,
  });
  if (!STORED_RESOURCES_AVAILABLE) return null;
  if (!canRead)
    return (
      <Notice message="You do not have permission to check whether this is a stored resource." />
    );
  if (query.error instanceof ApiError && query.error.status === 404)
    return null;
  if (query.isLoading) return null;
  if (query.isError)
    return (
      <QueryError
        query={query}
        fallback="Could not check the stored resource."
      />
    );
  if (!query.isSuccess) return null;
  return (
    <Notice
      variant={ThemeVariant.Primary}
      message={
        <>
          This is a stored {kind === "target" ? "target" : "authentication"}.
          SOARCA uses the stored version and its field mappings when the
          playbook runs.{" "}
          <Link
            $to={kind === "target" ? PATHS.TARGETS : PATHS.AUTHENTICATION_INFO}
          >
            Open Resources
          </Link>
        </>
      }
    />
  );
};
