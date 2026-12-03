import type {
  CacaoFieldMapping,
  CacaoResource,
  CacaoResourceKind,
  CacaoResourceObjects,
  MappingSource,
  NewStoredVariable,
  PlaybookMapping,
  PlaybookResolve,
  SecretBackend,
  SecretMetadata,
  SecretVersion,
  StoredVariable,
  StoredVariableVersion,
} from "@/types";
import { mappingSources } from "./mappingSources";
import {
  ApiError,
  deleteToApi,
  fetchFromApi,
  HttpMutationMethod,
  mutationToApi,
} from "./utils";

const segment = (value: string) => encodeURIComponent(value);

const deleteStoredResource = (url: string, conflictMessage: string) =>
  deleteToApi(url).catch((error: unknown) => {
    if (!(error instanceof ApiError) || error.status !== 409) throw error;
    const body = error.responseBody;
    const details =
      body !== null &&
      typeof body === "object" &&
      "message" in body &&
      typeof body.message === "string"
        ? body.message.trim()
        : "";
    throw new ApiError(
      error.status,
      {
        ...error.details,
        message: details ? `${conflictMessage} ${details}` : conflictMessage,
      },
      body,
    );
  });

export const getSecretBackend = () =>
  fetchFromApi<SecretBackend>(`/api/secret/backend`);

export const getSecrets = () => fetchFromApi<SecretMetadata[]>(`/api/secret/`);

export const getSecretVersions = (secret: string) =>
  fetchFromApi<SecretVersion[]>(`/api/secret/${segment(secret)}/versions`);

export const getVariables = () =>
  fetchFromApi<StoredVariable[]>(`/api/variable/`);

export const getVariableVersions = (variable: string) =>
  fetchFromApi<StoredVariableVersion[]>(
    `/api/variable/${segment(variable)}/versions`,
  );

export const createVariable = (variable: NewStoredVariable) =>
  mutationToApi<StoredVariable>(
    HttpMutationMethod.POST,
    `/api/variable/`,
    variable,
  );

/** Writes a new version. `version` is the one the user saw; a stale one gives 409. */
export const updateVariableValue = (
  variable: string,
  version: number,
  value: string,
) =>
  mutationToApi<StoredVariable>(
    HttpMutationMethod.PUT,
    `/api/variable/${segment(variable)}`,
    { version, value },
  );

export const updateVariableDescription = (
  variable: string,
  description: string,
) =>
  mutationToApi<StoredVariable>(
    HttpMutationMethod.PATCH,
    `/api/variable/${segment(variable)}`,
    { description },
  );

export const deleteVariable = (variable: string) =>
  deleteStoredResource(
    `/api/variable/${segment(variable)}`,
    "This variable is still in use. Remove its mappings before deleting it.",
  );

/** Resolves to null when the playbook has no mapping yet. */
export const getPlaybookMapping = (playbookId: string) =>
  fetchFromApi<PlaybookMapping>(
    `/api/playbook/${segment(playbookId)}/mapping`,
  ).catch((error: unknown) => {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  });

/** `version` is the mapping version the user edited, or 0 for a new mapping. */
export const savePlaybookMapping = (
  playbookId: string,
  version: number,
  variables: Record<string, MappingSource>,
) =>
  mutationToApi<PlaybookMapping>(
    HttpMutationMethod.PUT,
    `/api/playbook/${segment(playbookId)}/mapping`,
    { version, variables },
  );

export const deletePlaybookMapping = (playbookId: string) =>
  deleteToApi(`/api/playbook/${segment(playbookId)}/mapping`);

export const resolvePlaybook = (playbookId: string) =>
  fetchFromApi<PlaybookResolve>(`/api/playbook/${segment(playbookId)}/resolve`);

const cacaoPath = (kind: CacaoResourceKind, id?: string) =>
  `/api/cacao/${kind}/${id ? segment(id) : ""}`;

export const getCacaoResources = <K extends CacaoResourceKind>(kind: K) =>
  fetchFromApi<CacaoResource<K>[]>(cacaoPath(kind));

export const getCacaoResource = <K extends CacaoResourceKind>(
  kind: K,
  id: string,
) => fetchFromApi<CacaoResource<K>>(cacaoPath(kind, id));

export const createCacaoResource = <K extends CacaoResourceKind>(
  kind: K,
  object: CacaoResourceObjects[K],
) =>
  mutationToApi<CacaoResource<K>>(HttpMutationMethod.POST, cacaoPath(kind), {
    object,
  });

export const updateCacaoResource = <K extends CacaoResourceKind>(
  kind: K,
  id: string,
  version: number,
  object: CacaoResourceObjects[K],
) =>
  mutationToApi<CacaoResource<K>>(HttpMutationMethod.PUT, cacaoPath(kind, id), {
    version,
    object,
  });

export const deleteCacaoResource = (kind: CacaoResourceKind, id: string) =>
  deleteStoredResource(
    cacaoPath(kind, id),
    `This ${kind === "target" ? "target" : "authentication"} is still in use. Remove its references before deleting it.`,
  );

const cacaoMappingPath = (kind: CacaoResourceKind, id: string) =>
  `${cacaoPath(kind, id)}/mapping`;

export const getCacaoFieldMapping = (kind: CacaoResourceKind, id: string) =>
  fetchFromApi<CacaoFieldMapping>(cacaoMappingPath(kind, id)).catch(
    (error: unknown) => {
      if (error instanceof ApiError && error.status === 404) return null;
      throw error;
    },
  );

export const saveCacaoFieldMapping = (
  kind: CacaoResourceKind,
  id: string,
  version: number,
  fields: Record<string, MappingSource>,
) =>
  mutationToApi<CacaoFieldMapping>(
    HttpMutationMethod.PUT,
    cacaoMappingPath(kind, id),
    { version, fields: mappingSources(fields) },
  );
