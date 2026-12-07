import type { MappingSource } from "@/types";

export const mappingSources = (
  variables: Record<string, MappingSource> = {},
): Record<string, MappingSource> =>
  Object.fromEntries(
    Object.entries(variables).map(([name, source]) => [
      name,
      {
        ...("secret" in source
          ? { secret: source.secret }
          : { variable: source.variable }),
        ...(source.version === undefined ? {} : { version: source.version }),
      },
    ]),
  );

const sameSource = (left: MappingSource, right: MappingSource) => {
  if ("secret" in left && "secret" in right)
    return left.secret === right.secret && left.version === right.version;
  if ("variable" in left && "variable" in right)
    return left.variable === right.variable && left.version === right.version;
  return false;
};

export const sameMappingSources = (
  first: Record<string, MappingSource>,
  second: Record<string, MappingSource>,
) => {
  const left = mappingSources(first);
  const right = mappingSources(second);
  const keys = Object.keys(left);
  return (
    keys.length === Object.keys(right).length &&
    keys.every(
      (key) => Object.hasOwn(right, key) && sameSource(left[key], right[key]),
    )
  );
};
