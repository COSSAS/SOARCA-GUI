import type { MappingSource, Playbook, Variable } from "@/types";

/** CACAO 2.0 variable-type-ov values. */
export const VARIABLE_TYPES = [
  "bool",
  "dictionary",
  "float",
  "hexstring",
  "integer",
  "ipv4-addr",
  "ipv6-addr",
  "long",
  "mac-addr",
  "hash",
  "md5-hash",
  "sha256-hash",
  "string",
  "uri",
  "uuid",
] as const;

export const getExternalVariables = (
  playbook: Pick<Playbook, "playbook_variables"> | undefined,
): [string, Variable][] =>
  Object.entries(playbook?.playbook_variables ?? {}).filter(
    ([, v]) => v.external === true,
  );

export const sourceLabel = (source: MappingSource) => {
  const name =
    "secret" in source
      ? `secret ${source.secret}`
      : `variable ${source.variable}`;
  return source.version ? `${name} (v${source.version})` : name;
};

export const AUTHENTICATION_FIELDS = {
  "http-basic": [
    { key: "user_id", label: "User ID" },
    { key: "password", label: "Password" },
  ],
  "user-auth": [
    { key: "username", label: "Username" },
    { key: "password", label: "Password" },
  ],
  oauth2: [
    { key: "token", label: "Token" },
    { key: "oauth_header", label: "OAuth header" },
  ],
  "private-key": [
    { key: "username", label: "Username" },
    { key: "private_key", label: "Private key" },
  ],
} as const;

export const AUTHENTICATION_TYPES = [
  "http-basic",
  "oauth2",
  "private-key",
  "user-auth",
];

export const CREDENTIAL_FIELDS = [
  "username",
  "user_id",
  "password",
  "token",
  "oauth_header",
  "private_key",
] as const;

export const authenticationFields = (type: string) =>
  Object.hasOwn(AUTHENTICATION_FIELDS, type)
    ? AUTHENTICATION_FIELDS[type as keyof typeof AUTHENTICATION_FIELDS]
    : [];

export const ADDRESS_TYPES = ["ipv4", "ipv6", "dname", "url", "l2mac", "vlan"];

export const TARGET_TYPES = [
  "group",
  "individual",
  "location",
  "organization",
  "sector",
  "http-api",
  "linux",
  "net-address",
  "security-category",
  "ssh",
];

export const TARGET_ADDRESS_REQUIRED_TYPES = [
  "http-api",
  "linux",
  "net-address",
  "ssh",
];

export const targetNeedsAddress = (type: string) =>
  TARGET_ADDRESS_REQUIRED_TYPES.includes(type);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export const targetFieldHasLiteral = (object: unknown, field: string) => {
  if (!isRecord(object)) return false;
  if (field === "port")
    return typeof object.port === "string" && object.port.trim() !== "";
  if (!field.startsWith("address.") || !isRecord(object.address)) return false;
  const values = object.address[field.slice("address.".length)];
  return (
    Array.isArray(values) &&
    values.some((value) => typeof value === "string" && value.trim() !== "")
  );
};

export const sameJson = (first: unknown, second: unknown): boolean => {
  if (Object.is(first, second)) return true;
  if (Array.isArray(first) && Array.isArray(second))
    return (
      first.length === second.length &&
      first.every((value, index) => sameJson(value, second[index]))
    );
  if (!isRecord(first) || !isRecord(second)) return false;
  const keys = Object.keys(first).filter((key) => first[key] !== undefined);
  const otherKeys = Object.keys(second).filter(
    (key) => second[key] !== undefined,
  );
  return (
    keys.length === otherKeys.length &&
    keys.every(
      (key) => Object.hasOwn(second, key) && sameJson(first[key], second[key]),
    )
  );
};
