import { useQuery } from "@tanstack/react-query";

import { storeQueries } from "@/api/storeQueries";
import { useAuth } from "@/auth/AuthContext";
import { Permissions } from "@/auth/permissions";
import { sourceLabel } from "@/cacaoResources";
import {
  Button,
  FormLabel,
  NotificationCard,
  ReferenceStatusText,
  SearchSelect,
  STATUS_HINTS,
  Text,
  ThemeSize,
  ThemeVariant,
} from "@/components";
import type { MappingSource, ReferenceStatus } from "@/types";

import { MappingVersionSelect } from "./MappingVersionSelect";

export const sourceValue = (source?: MappingSource) =>
  source &&
  ("secret" in source
    ? `secret:${source.secret}`
    : `variable:${source.variable}`);

export const sourceFromValue = (value: string): MappingSource => {
  const separator = value.indexOf(":");
  const name = value.slice(separator + 1);
  return value.slice(0, separator) === "secret"
    ? { secret: name }
    : { variable: name };
};

export const useResourceSources = (type?: string) => {
  const { can } = useAuth();
  const canRead = can(Permissions.VariableRead) || can(Permissions.SecretRead);
  const variables = useQuery({
    ...storeQueries.variables(),
    enabled: can(Permissions.VariableRead),
  });
  const secrets = useQuery({
    ...storeQueries.secrets(),
    enabled: can(Permissions.SecretRead),
  });
  const options = [
    ...(variables.data ?? []).map((variable) => ({
      value: `variable:${variable.name}`,
      label: `Variable: ${variable.name} (${variable.type})`,
      disabled: !!type && variable.type !== type,
    })),
    ...(secrets.data ?? [])
      .filter((secret) => secret.kind !== "invalid")
      .map((secret) => ({
        value: `secret:${secret.name}`,
        label: `Secret: ${secret.name}`,
      })),
  ];
  return { canRead, variables, secrets, options };
};

export const ResourceSourceFeedback = () => {
  const { variables, secrets } = useResourceSources();
  return (
    <>
      {(variables.isLoadingError || secrets.isLoadingError) && (
        <NotificationCard $variant={ThemeVariant.Error} role="alert">
          <Text>
            Could not load{" "}
            {[
              variables.isLoadingError && "stored variables",
              secrets.isLoadingError && "secrets",
            ]
              .filter(Boolean)
              .join(" and ")}
            .
          </Text>
          <Button
            $size={ThemeSize.Small}
            $ghost
            disabled={variables.isFetching || secrets.isFetching}
            onClick={() => {
              if (variables.isLoadingError) void variables.refetch();
              if (secrets.isLoadingError) void secrets.refetch();
            }}
          >
            Try again
          </Button>
        </NotificationCard>
      )}
    </>
  );
};

export const ResourceSourceSelect: React.FC<{
  id: string;
  source?: MappingSource;
  status?: ReferenceStatus;
  required?: boolean;
  disabled?: boolean;
  onChange: (source?: MappingSource) => void;
}> = ({ id, source, status, required, disabled, onChange }) => {
  const { canRead, variables, secrets, options } = useResourceSources();
  const selected = sourceValue(source);
  const selectOptions =
    source && selected && !options.some((option) => option.value === selected)
      ? [
          ...options,
          { value: selected, label: sourceLabel(source), disabled: true },
        ]
      : options;

  return (
    <>
      <SearchSelect
        inputId={id}
        $size={ThemeSize.Small}
        $required={required}
        $options={selectOptions}
        $loading={variables.isLoading || secrets.isLoading}
        $disabled={disabled || !canRead}
        $value={selected}
        $onChange={(value) =>
          onChange(value ? sourceFromValue(value) : undefined)
        }
        $placeholder="Select a variable or secret"
        $emptyMessage={
          canRead
            ? "No stored resources found"
            : "You do not have permission to read stored resources"
        }
      />
      {source && (
        <>
          <FormLabel as="span">Version</FormLabel>
          <MappingVersionSelect
            source={source}
            disabled={disabled}
            onChange={onChange}
          />
        </>
      )}
      {status && status !== "ok" && (
        <ReferenceStatusText status={status}>
          {STATUS_HINTS[status]}
        </ReferenceStatusText>
      )}
    </>
  );
};
