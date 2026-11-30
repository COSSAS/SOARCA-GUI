import { useQuery } from "@tanstack/react-query";

import { storeQueries } from "@/api/storeQueries";
import { useAuth } from "@/auth/AuthContext";
import { Permissions } from "@/auth/permissions";
import {
  Button,
  NotificationCard,
  SearchSelect,
  Text,
  ThemeSize,
  ThemeVariant,
} from "@/components";
import type { MappingSource } from "@/types";

export const MappingVersionSelect: React.FC<{
  source: MappingSource;
  disabled?: boolean;
  onChange: (source: MappingSource) => void;
}> = ({ source, disabled, onChange }) => {
  const { can } = useAuth();
  const secretName = "secret" in source ? source.secret : "";
  const variableName = "variable" in source ? source.variable : "";
  const canRead = secretName
    ? can(Permissions.SecretRead)
    : can(Permissions.VariableRead);
  const secrets = useQuery({
    ...storeQueries.secretVersions(secretName),
    enabled: !!secretName && canRead && !disabled,
  });
  const variables = useQuery({
    ...storeQueries.variableVersions(variableName),
    enabled: !!variableName && canRead && !disabled,
  });
  const query = secretName ? secrets : variables;
  const versions = query.data ?? [];
  const options = [
    { value: "latest", label: "Latest" },
    ...versions.map((entry) => ({
      value: String(entry.version),
      label: `Version ${entry.version}${entry.current ? " (current)" : ""}${"deleted" in entry && entry.deleted ? " (deleted)" : ""}${"destroyed" in entry && entry.destroyed ? " (destroyed)" : ""}`,
      disabled:
        ("deleted" in entry && !!entry.deleted) ||
        ("destroyed" in entry && !!entry.destroyed),
    })),
    ...(source.version !== undefined &&
    !versions.some((entry) => entry.version === source.version)
      ? [
          {
            value: String(source.version),
            label: `Version ${source.version} (not available)`,
            disabled: true,
          },
        ]
      : []),
  ];

  return (
    <>
      <SearchSelect
        $size={ThemeSize.Small}
        $ariaLabel={`Version for ${secretName || variableName}`}
        $clearable={false}
        $options={options}
        $value={
          source.version === undefined ? "latest" : String(source.version)
        }
        $onChange={(value) => {
          if (!value) return;
          const base =
            "secret" in source
              ? { secret: source.secret }
              : { variable: source.variable };
          onChange(
            value === "latest" ? base : { ...base, version: Number(value) },
          );
        }}
        $disabled={disabled || !canRead || query.isLoadingError}
        $loading={query.isLoading}
      />
      {query.isLoadingError && (
        <NotificationCard $variant={ThemeVariant.Error} role="alert">
          <Text>Could not load versions for {secretName || variableName}.</Text>
          <Button
            $size={ThemeSize.Small}
            $ghost
            disabled={query.isFetching}
            onClick={() => void query.refetch()}
          >
            Try again
          </Button>
        </NotificationCard>
      )}
    </>
  );
};
