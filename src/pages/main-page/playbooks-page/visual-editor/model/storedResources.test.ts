import { describe, expect, it } from "vitest";

import type { CacaoResource } from "@/types";

import { createEmptyPlaybook } from "./edits";
import { addStoredToPlaybook } from "./storedResources";

const auth: CacaoResource<"authentication-info"> = {
  version: 1,
  modified: "2026-01-01",
  modified_by: "identity--1",
  object: {
    id: "http-basic--1",
    type: "http-basic",
    name: "Account",
    user_id: "",
    password: "",
  },
};
const target: CacaoResource<"target"> = {
  version: 1,
  modified: "2026-01-01",
  modified_by: "identity--1",
  object: {
    id: "http-api--1",
    type: "http-api",
    name: "Firewall",
    authentication_info: auth.object.id,
  },
};

describe("addStoredToPlaybook", () => {
  it("adds a target and its authentication under the original IDs without replacing inline entries", () => {
    const playbook = createEmptyPlaybook("cacao-2.0");
    playbook.target_definitions = {
      "ssh--inline": { name: "Host", type: "ssh" },
    };
    const result = addStoredToPlaybook(playbook, {
      kind: "target",
      resource: target,
      authentication: auth,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.playbook.target_definitions).toEqual({
      "ssh--inline": playbook.target_definitions["ssh--inline"],
      [target.object.id]: target.object,
    });
    expect(
      result.playbook.authentication_info_definitions?.[auth.object.id],
    ).toEqual(auth.object);
    expect(playbook.authentication_info_definitions).toBeUndefined();
  });

  it("refuses conflicting copies", () => {
    const playbook = createEmptyPlaybook("cacao-2.0");
    playbook.authentication_info_definitions = {
      [auth.object.id]: { ...auth.object, name: "Different" },
    };
    expect(
      addStoredToPlaybook(playbook, {
        kind: "target",
        resource: target,
        authentication: auth,
      }),
    ).toMatchObject({
      ok: false,
      error: expect.stringContaining("different authentication"),
    });
  });

  it("requires a target's referenced authentication to exist", () => {
    const playbook = createEmptyPlaybook("cacao-2.0");
    expect(
      addStoredToPlaybook(playbook, { kind: "target", resource: target }),
    ).toMatchObject({
      ok: false,
      error: expect.stringContaining("not available"),
    });
  });
});
