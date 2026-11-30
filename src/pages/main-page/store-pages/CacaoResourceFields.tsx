import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { storeQueries } from "@/api/storeQueries";
import { useAuth } from "@/auth/AuthContext";
import { Permissions } from "@/auth/permissions";
import {
  ADDRESS_TYPES,
  authenticationFields,
  sourceLabel,
  targetNeedsAddress,
} from "@/cacaoResources";
import {
  FormGroup,
  FormLabel,
  Input,
  NotificationCard,
  ReferenceStatusText,
  RequiredMark,
  SearchSelect,
  STATUS_HINTS,
  Text,
  ThemeSize,
  ThemeVariant,
} from "@/components";
import type {
  AgentTarget,
  AuthenticationInformation,
  MappingSource,
  ReferenceStatus,
} from "@/types";

import { ResourceSourceSelect } from "./ResourceSourceSelect";
import { Muted, SourceControls } from "./StorePages.styles";

export type DraftObject = AuthenticationInformation &
  Partial<AgentTarget> & { id: string };

/** `null` is a target field switched to a source that is not picked yet. */
export type DraftFields = Record<string, MappingSource | null>;

export type FieldsProps = {
  prefix: string;
  editable: boolean;
  canWrite: boolean;
  canMap: boolean;
  disabled: boolean;
  object: DraftObject;
  fields: DraftFields;
  setObject: (update: (object: DraftObject) => DraftObject) => void;
  setField: (key: string, source?: MappingSource | null) => void;
  savedStatus: (key: string) => ReferenceStatus | undefined;
};

export const DisplayField = ({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) => (
  <FormGroup>
    <FormLabel as="span">{label}</FormLabel>
    <Text>{children || "Not set"}</Text>
  </FormGroup>
);

const SourceText = ({
  source,
  status,
}: {
  source?: MappingSource | null;
  status?: ReferenceStatus;
}) => (
  <>
    {source ? sourceLabel(source) : "Not set"}
    {status && status !== "ok" && (
      <>
        {" "}
        <ReferenceStatusText status={status}>
          {STATUS_HINTS[status]}
        </ReferenceStatusText>
      </>
    )}
  </>
);

const sourceSelect = (
  { prefix, canMap, disabled, fields, setField, savedStatus }: FieldsProps,
  key: string,
  /** A target field keeps its mapped mode when the source is cleared. */
  mapped?: { required?: boolean },
) => (
  <ResourceSourceSelect
    id={`${prefix}-${key}`}
    source={fields[key] ?? undefined}
    status={savedStatus(key)}
    required={mapped?.required}
    disabled={!canMap || disabled}
    onChange={(source) => setField(key, source ?? (mapped ? null : undefined))}
  />
);

export const AuthenticationFields = (props: FieldsProps) => {
  const { prefix, editable, object, fields, savedStatus } = props;
  const known = authenticationFields(object.type);
  const credentials = [
    ...known,
    ...Object.keys(fields)
      .filter((key) => !known.some((field) => field.key === key))
      .map((key) => ({ key, label: key })),
  ];
  if (!credentials.length)
    return (
      <Muted as="p">
        This authentication type is not supported by this editor. Existing
        fields are preserved.
      </Muted>
    );
  return (
    <>
      {credentials.map(({ key, label }) =>
        editable ? (
          <FormGroup key={key}>
            <FormLabel htmlFor={`${prefix}-${key}`}>{label}</FormLabel>
            {sourceSelect(props, key)}
          </FormGroup>
        ) : (
          <DisplayField key={key} label={label}>
            <SourceText source={fields[key]} status={savedStatus(key)} />
          </DisplayField>
        ),
      )}
    </>
  );
};

const setAddress = (object: DraftObject, type: string, values: string[]) => {
  const address = { ...object.address };
  if (values.length) address[type] = values;
  else delete address[type];
  const { address: _, ...rest } = object;
  return Object.keys(address).length ? { ...rest, address } : rest;
};

/**
 * The target as stored: mapped fields hold empty placeholders (`""` / `[""]`),
 * and unmapped empty placeholders are stripped.
 */
export const storedTarget = (object: DraftObject, fields: DraftFields) => {
  let next = object;
  if ("port" in fields) {
    next = { ...next, port: "" };
  } else if (next.port === "") {
    const { port: _, ...rest } = next;
    next = rest;
  }

  for (const [type, values] of Object.entries(next.address ?? {})) {
    if (`address.${type}` in fields) continue;
    const nonEmpty = values.filter((value) => value.trim() !== "");
    next = setAddress(next, type, nonEmpty);
  }

  for (const key of Object.keys(fields)) {
    if (key.startsWith("address.")) {
      next = setAddress(next, key.slice("address.".length), [""]);
    }
  }
  return next;
};

const isValidPort = (port: string | undefined) => {
  if (!port) return true;
  if (!/^\d+$/.test(port)) return false;
  const num = Number(port);
  return num >= 1 && num <= 65535;
};

const addressTypes = (object: DraftObject, fields: DraftFields) => [
  ...new Set([
    ...ADDRESS_TYPES,
    ...Object.keys(object.address ?? {}),
    ...Object.keys(fields)
      .filter((key) => key.startsWith("address."))
      .map((key) => key.slice(8)),
  ]),
];

const hasAddress = (object: DraftObject, fields: DraftFields, type: string) =>
  `address.${type}` in fields
    ? !!fields[`address.${type}`]
    : !!object.address?.[type]?.[0]?.trim();

export const targetIsValid = (object: DraftObject, fields: DraftFields) =>
  !!object.name?.trim() &&
  ("port" in fields || isValidPort(object.port)) &&
  (!targetNeedsAddress(object.type) ||
    addressTypes(object, fields).some((type) =>
      hasAddress(object, fields, type),
    ));

const MODES = [
  { value: "literal", label: "Value" },
  { value: "mapped", label: "Variable or secret" },
];

/** A target field holds either a literal value or a mapped source. */
const SourceField = ({
  props,
  field,
  label,
  marked,
  required,
  children,
}: {
  props: FieldsProps;
  field: string;
  label: string;
  marked?: boolean;
  required?: boolean;
  children: React.ReactNode;
}) => {
  const mapped = field in props.fields;
  return (
    <FormGroup>
      <FormLabel htmlFor={`${props.prefix}-${field}`}>
        {label}
        {marked && <RequiredMark />}
      </FormLabel>
      <SourceControls>
        <SearchSelect
          $ariaLabel={`${label} source`}
          $size={ThemeSize.Small}
          $value={mapped ? "mapped" : "literal"}
          $onChange={(mode) =>
            props.setField(field, mode === "mapped" ? null : undefined)
          }
          $options={MODES}
          $clearable={false}
          $disabled={!props.canWrite || !props.canMap || props.disabled}
        />
        <FormGroup>
          {mapped ? sourceSelect(props, field, { required }) : children}
        </FormGroup>
      </SourceControls>
    </FormGroup>
  );
};

export const TargetFields = (props: FieldsProps) => {
  const { prefix, editable, canWrite, disabled, object, fields, setObject } =
    props;
  const { can } = useAuth();
  const canReadAuth = can(Permissions.AuthenticationInfoRead);
  const auth = useQuery({
    ...storeQueries.cacaoResources("authentication-info"),
    enabled: canReadAuth,
  });
  const [addressType, setAddressType] = useState(
    () =>
      Object.keys(fields)
        .find((key) => key.startsWith("address."))
        ?.slice(8) ??
      Object.keys(object.address ?? {})[0] ??
      "url",
  );
  const types = addressTypes(object, fields);

  if (!editable)
    return (
      <>
        {types
          .filter(
            (type) => object.address?.[type] || `address.${type}` in fields,
          )
          .map((type) => (
            <DisplayField key={type} label={`Address (${type})`}>
              {`address.${type}` in fields ? (
                <SourceText
                  source={fields[`address.${type}`]}
                  status={props.savedStatus(`address.${type}`)}
                />
              ) : (
                object.address?.[type]?.join(", ")
              )}
            </DisplayField>
          ))}
        <DisplayField label="Port">
          {"port" in fields ? (
            <SourceText
              source={fields.port}
              status={props.savedStatus("port")}
            />
          ) : (
            object.port
          )}
        </DisplayField>
        <DisplayField label="Authentication">
          {auth.data?.find(
            (item) => item.object.id === object.authentication_info,
          )?.object.name || object.authentication_info}
        </DisplayField>
      </>
    );

  const needsAddress = targetNeedsAddress(object.type);
  const required =
    needsAddress &&
    !types.some(
      (type) => type !== addressType && hasAddress(object, fields, type),
    );
  const addresses = object.address?.[addressType] ?? [];
  const portInvalid = !("port" in fields) && !isValidPort(object.port);

  const changeAddressType = (next?: string) => {
    if (!next) return;
    const trimmed = next.trim();
    if (!/^[a-z0-9_-]+$/i.test(trimmed) || trimmed === addressType) return;
    if (fields[`address.${addressType}`] === null) {
      props.setField(`address.${addressType}`, undefined);
    }
    setAddressType(trimmed);
  };

  return (
    <>
      <FormGroup>
        <FormLabel htmlFor={`${prefix}-address-type`}>Address type</FormLabel>
        <SearchSelect
          inputId={`${prefix}-address-type`}
          $size={ThemeSize.Small}
          $options={types.map((value) => ({ value, label: value }))}
          $creatable={canWrite}
          $clearable={false}
          $disabled={!canWrite || disabled}
          $value={addressType}
          $onChange={changeAddressType}
        />
      </FormGroup>
      <SourceField
        props={props}
        field={`address.${addressType}`}
        label="Address"
        marked={needsAddress}
        required={required}
      >
        <Input
          id={`${prefix}-address.${addressType}`}
          $size={ThemeSize.Small}
          aria-required={required || undefined}
          placeholder="Type an address"
          value={addresses[0] ?? ""}
          title={
            addresses.length > 1
              ? "SOARCA uses the first address. Additional imported addresses are preserved."
              : undefined
          }
          disabled={!canWrite || disabled}
          onChange={({ target: { value } }) =>
            setObject((current) => {
              const extra = (current.address?.[addressType] ?? []).slice(1);
              return setAddress(
                current,
                addressType,
                value || extra.length ? [value, ...extra] : [],
              );
            })
          }
        />
      </SourceField>
      <SourceField props={props} field="port" label="Port">
        <Input
          id={`${prefix}-port`}
          $size={ThemeSize.Small}
          placeholder="1-65535"
          $hasError={portInvalid}
          value={object.port ?? ""}
          disabled={!canWrite || disabled}
          onChange={({ target: { value } }) =>
            setObject((current) => ({ ...current, port: value || undefined }))
          }
        />
      </SourceField>
      <FormGroup>
        <FormLabel htmlFor={`${prefix}-authentication`}>
          Authentication
        </FormLabel>
        <SearchSelect
          inputId={`${prefix}-authentication`}
          $size={ThemeSize.Small}
          $options={(auth.data ?? []).map((item) => ({
            value: item.object.id,
            label: `${item.object.name || item.object.id} (${item.object.type})`,
          }))}
          $value={object.authentication_info}
          $disabled={!canWrite || !canReadAuth || disabled}
          $loading={auth.isLoading}
          $onChange={(value) =>
            setObject((current) => ({
              ...current,
              authentication_info: value || undefined,
            }))
          }
        />
        {auth.isLoadingError && (
          <NotificationCard $variant={ThemeVariant.Error} role="alert">
            <Text>
              Could not load stored authentication. Try reopening this dialog.
            </Text>
          </NotificationCard>
        )}
      </FormGroup>
    </>
  );
};
