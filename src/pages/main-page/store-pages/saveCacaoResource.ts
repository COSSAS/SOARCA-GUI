import { mappingSources, sameMappingSources } from "@/api/mappingSources";
import {
  createCacaoResource,
  saveCacaoFieldMapping,
  updateCacaoResource,
} from "@/api/store";
import { sameJson, targetFieldHasLiteral } from "@/cacaoResources";
import type {
  CacaoFieldMapping,
  CacaoResource,
  CacaoResourceKind,
  CacaoResourceObjects,
  MappingSource,
} from "@/types";

export type CacaoSnapshot<K extends CacaoResourceKind = CacaoResourceKind> = {
  resource: CacaoResource<K> | null;
  mapping: CacaoFieldMapping | null;
};

/**
 * Writes the object and its field mapping with plain versioned PUTs.
 * `onStep` gets the stored state after each request, so a retry after a
 * failure continues from there and a 409 means someone else changed it.
 */
export const saveCacaoResource = async <K extends CacaoResourceKind>({
  kind,
  object,
  fields,
  base,
  onStep,
}: {
  kind: K;
  object: CacaoResourceObjects[K] & { id: string };
  fields: Record<string, MappingSource>;
  base: CacaoSnapshot<K>;
  onStep: (snapshot: CacaoSnapshot<K>) => void;
}) => {
  let { resource, mapping } = base;
  const putMapping = async (next: Record<string, MappingSource>) => {
    mapping = await saveCacaoFieldMapping(
      kind,
      object.id,
      mapping?.version ?? 0,
      next,
    );
    onStep({ resource, mapping });
  };

  // The backend rejects a target field that is set and mapped at once, so
  // mappings replaced by a literal go before the object is written.
  if (kind === "target" && mapping) {
    const kept = Object.fromEntries(
      Object.entries(mappingSources(mapping.fields)).filter(
        ([field]) => !targetFieldHasLiteral(object, field),
      ),
    );
    if (!sameMappingSources(mapping.fields, kept)) await putMapping(kept);
  }
  if (!resource || !sameJson(resource.object, object)) {
    resource = resource
      ? await updateCacaoResource(kind, object.id, resource.version, object)
      : await createCacaoResource(kind, object);
    onStep({ resource, mapping });
  }
  if (!sameMappingSources(mapping?.fields ?? {}, fields))
    await putMapping(fields);
};
