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
