import { beforeEach, describe, expect, it, vi } from "vitest";

import * as store from "@/api/store";
import type { CacaoFieldMapping, CacaoResource, MappingSource } from "@/types";

import { saveCacaoResource, type CacaoSnapshot } from "./saveCacaoResource";

vi.mock("@/api/store", () => ({
  createCacaoResource: vi.fn(),
  saveCacaoFieldMapping: vi.fn(),
  updateCacaoResource: vi.fn(),
}));

const id = "http-api--1";
const resource = (
  version: number,
  patch: Partial<CacaoResource<"target">["object"]> = {},
): CacaoResource<"target"> => ({
  version,
  modified: "2026-01-01",
  modified_by: "identity--1",
  object: {
    id,
    type: "http-api",
    name: "Firewall",
    address: { url: ["https://old.example"] },
    port: "",
    ...patch,
  },
});
const mapping = (
  version: number,
  fields: Record<string, MappingSource>,
): CacaoFieldMapping => ({
  version,
  modified: "2026-01-01",
  modified_by: "identity--1",
  fields,
});

beforeEach(() => vi.resetAllMocks());

describe("saveCacaoResource", () => {
  it("removes old mappings before writing literals and adds new mappings after clearing literals", async () => {
    const original = resource(1);
    const updated = resource(2, { port: "443", address: { url: [""] } });
    const oldMapping = mapping(1, { port: { variable: "port" } });
    const newFields = { "address.url": { secret: "webhook" } };
    vi.mocked(store.saveCacaoFieldMapping)
      .mockResolvedValueOnce(mapping(2, {}))
      .mockResolvedValueOnce(mapping(3, newFields));
    vi.mocked(store.updateCacaoResource).mockResolvedValue(updated);

    await saveCacaoResource({
      kind: "target",
      object: updated.object,
      fields: newFields,
      base: { resource: original, mapping: oldMapping },
      onStep: vi.fn(),
    });

    expect(store.saveCacaoFieldMapping).toHaveBeenNthCalledWith(
      1,
      "target",
      id,
      1,
      {},
    );
    expect(store.updateCacaoResource).toHaveBeenCalledWith(
      "target",
      id,
      1,
      updated.object,
    );
    expect(store.saveCacaoFieldMapping).toHaveBeenNthCalledWith(
      2,
      "target",
      id,
      2,
      newFields,
    );
    expect(
      vi.mocked(store.saveCacaoFieldMapping).mock.invocationCallOrder[0],
    ).toBeLessThan(
      vi.mocked(store.updateCacaoResource).mock.invocationCallOrder[0],
    );
    expect(
      vi.mocked(store.updateCacaoResource).mock.invocationCallOrder[0],
    ).toBeLessThan(
      vi.mocked(store.saveCacaoFieldMapping).mock.invocationCallOrder[1],
    );
  });

  it("continues a failed save from the last stored step", async () => {
    const original = resource(1);
    const updated = resource(2, { address: { url: [""] } });
    const fields = { "address.url": { secret: "webhook" } };
    vi.mocked(store.updateCacaoResource).mockResolvedValue(updated);
    vi.mocked(store.saveCacaoFieldMapping)
      .mockRejectedValueOnce(new Error("Connection lost"))
      .mockResolvedValueOnce(mapping(1, fields));
    let base: CacaoSnapshot<"target"> = { resource: original, mapping: null };
    const save = () =>
      saveCacaoResource({
        kind: "target",
        object: updated.object,
        fields,
        base,
        onStep: (step) => (base = step),
      });

    await expect(save()).rejects.toThrow("Connection lost");
    await save();

    expect(store.updateCacaoResource).toHaveBeenCalledTimes(1);
    expect(store.saveCacaoFieldMapping).toHaveBeenNthCalledWith(
      2,
      "target",
      id,
      0,
      fields,
    );
  });
});
