import { useQuery } from "@tanstack/react-query";

import { storeQueries } from "@/api/storeQueries";
import { ApiError } from "@/api/utils";
import { useAuth } from "@/auth/AuthContext";
import { Permissions } from "@/auth/permissions";
import {
  Link,
  NotificationCard,
  QueryError,
  Text,
  ThemeVariant,
} from "@/components";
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
  const canRead = can(
    kind === "target"
      ? Permissions.TargetRead
      : Permissions.AuthenticationInfoRead,
  );
  const query = useQuery({
    ...storeQueries.cacaoResource(kind, id),
    enabled: canRead,
    retry: false,
  });
  if (!canRead)
    return (
      <NotificationCard $variant={ThemeVariant.Warning} role="alert">
        <Text>
          You do not have permission to check whether this is a stored resource.
        </Text>
      </NotificationCard>
    );
  if (query.error instanceof ApiError && query.error.status === 404)
    return null;
  if (query.isLoading)
    return <Text role="status">Checking stored resource...</Text>;
  if (query.isError)
    return (
      <NotificationCard $variant={ThemeVariant.Error} role="alert">
        <QueryError
          query={query}
          fallback="Could not check the stored resource."
        />
      </NotificationCard>
    );
  if (!query.isSuccess) return null;
  return (
    <NotificationCard $variant={ThemeVariant.Primary}>
      <Text>
        This is a stored {kind === "target" ? "target" : "authentication"}.
        SOARCA uses the stored version and its field mappings when the playbook
        runs.{" "}
        <Link
          $to={kind === "target" ? PATHS.TARGETS : PATHS.AUTHENTICATION_INFO}
        >
          Open Resources
        </Link>
      </Text>
    </NotificationCard>
  );
};
