export const isLegalPlaybookVariableName = (name: string) =>
  /^__[A-Za-z0-9_]+__$/.test(name);

export const validateVariableName = (
  name: string,
  existing: Iterable<string>,
): string | undefined => {
  if (!isLegalPlaybookVariableName(name))
    return "Use letters, numbers and underscores in the variable name.";
  for (const other of existing)
    if (other === name) return `${name} already exists`;
  return undefined;
};

export const generatedPlaybookVariableName = (
  resourceName: string,
  existing: Iterable<string>,
) => {
  const used = new Set(existing);
  const base =
    resourceName.replace(/[^A-Za-z0-9_]/g, "_").replace(/^_+|_+$/g, "") ||
    "variable";
  const first = `__${base}__`;
  if (!used.has(first)) return first;
  for (let suffix = 2; ; suffix++) {
    const candidate = `__${base}_${suffix}__`;
    if (!used.has(candidate)) return candidate;
  }
};
