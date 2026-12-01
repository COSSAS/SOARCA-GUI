import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import { storeQueries } from "@/api/storeQueries";
import { useAuth } from "@/auth/AuthContext";
import { Permissions } from "@/auth/permissions";
import { sourceLabel } from "@/cacaoResources";
import {
  FormLabel,
  Notice,
  ReferenceStatusText,
  SearchSelect,
  STATUS_HINTS,
  ThemeSize,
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

type Lookup = {
  /** Plural, for example `secrets`. */
  label: string;
  query: Pick<
    UseQueryResult<unknown, Error>,
    "isLoadingError" | "isFetching" | "refetch"
  >;
};

/** One card for the lists a form could not load, placed at the top of the form. */
export const LookupError = ({ lookups }: { lookups: Lookup[] }) => {
  const failed = lookups.filter((lookup) => lookup.query.isLoadingError);
  if (failed.length === 0) return null;
  return (
    <Notice
      message={`Could not load ${failed.map((lookup) => lookup.label).join(" and ")}.`}
      retrying={failed.some((lookup) => lookup.query.isFetching)}
      onRetry={() => {
        for (const lookup of failed) void lookup.query.refetch();
      }}
    />
  );
};

export const sourceLookups = ({
  variables,
  secrets,
}: Pick<ReturnType<typeof useResourceSources>, "variables" | "secrets">) => [
  { label: "stored variables", query: variables },
  { label: "secrets", query: secrets },
];

/** The lookup errors of the CACAO resource form. Targets also list the stored authentication. */
export const ResourceSourceFeedback = ({ target }: { target: boolean }) => {
  const { can } = useAuth();
  const sources = useResourceSources();
  const authentication = useQuery({
    ...storeQueries.cacaoResources("authentication-info"),
    enabled: target && can(Permissions.AuthenticationInfoRead),
  });
  return (
    <LookupError
      lookups={[
        ...sourceLookups(sources),
        ...(target
          ? [{ label: "stored authentication", query: authentication }]
          : []),
      ]}
    />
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
