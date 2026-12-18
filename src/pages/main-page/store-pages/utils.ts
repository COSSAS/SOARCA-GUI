import { parseDate } from "@/utils";

/** `identity--8a3e0f52-...` becomes `8a3e0f52`, enough to tell users apart. */
export const shortIdentity = (identity: string) =>
  identity.replace(/^identity--/, "").slice(0, 8);

export const formatStoreDate = (value: string) =>
  parseDate(value)?.toLocaleDateString(undefined, {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }) ||
  value ||
  "—";

export const matchesSearch = (search: string, ...fields: string[]) => {
  const needle = search.trim().toLowerCase();
  return !needle || fields.some((f) => f.toLowerCase().includes(needle));
};
