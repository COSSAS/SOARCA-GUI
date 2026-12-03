import { sameJson } from "@/cacaoResources";
import type { CacaoResource, Playbook } from "@/types";

export type StoredSelection =
  | {
      kind: "authentication-info";
      resource: CacaoResource<"authentication-info">;
    }
  | {
      kind: "target";
      resource: CacaoResource<"target">;
      authentication?: CacaoResource<"authentication-info">;
    };

export const addStoredToPlaybook = (
  playbook: Playbook,
  selection: StoredSelection,
): { ok: true; playbook: Playbook } | { ok: false; error: string } => {
  const authentication =
    selection.kind === "authentication-info"
      ? selection.resource
      : selection.authentication;
  if (authentication) {
    const existing =
      playbook.authentication_info_definitions?.[authentication.object.id];
    if (existing && !sameJson(existing, authentication.object))
      return {
        ok: false,
        error: `A different authentication copy with ID ${authentication.object.id} is already in this playbook. Remove it before adding the stored version.`,
      };
  }
  if (selection.kind === "target") {
    const target = selection.resource.object;
    const existing = playbook.target_definitions?.[target.id];
    if (existing && !sameJson(existing, target))
      return {
        ok: false,
        error: `A different target copy with ID ${target.id} is already in this playbook. Remove it before adding the stored version.`,
      };
    if (
      target.authentication_info &&
      authentication?.object.id !== target.authentication_info &&
      !playbook.authentication_info_definitions?.[target.authentication_info]
    )
      return {
        ok: false,
        error: `The target's authentication ${target.authentication_info} is not available in this playbook.`,
      };
  }
  const next: Playbook = {
    ...playbook,
    ...(authentication && {
      authentication_info_definitions: {
        ...playbook.authentication_info_definitions,
        [authentication.object.id]: authentication.object,
      },
    }),
    ...(selection.kind === "target" && {
      target_definitions: {
        ...playbook.target_definitions,
        [selection.resource.object.id]: selection.resource.object,
      },
    }),
  };
  return { ok: true, playbook: next };
};
