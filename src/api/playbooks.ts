import { Playbook } from "@/types";
import {
  deleteToApi,
  fetchFromApi,
  HttpMutationMethod,
  isUnsetDate,
  mutationToApi,
} from "./utils";

const dropUnsetDates = (playbook: Playbook): Playbook => {
  const next = { ...playbook };
  if (isUnsetDate(next.valid_from)) delete next.valid_from;
  if (isUnsetDate(next.valid_until)) delete next.valid_until;
  return next;
};

// The database store encodes an empty list as null.
export const getPlaybooks = (signal?: AbortSignal) =>
  fetchFromApi<Playbook[] | null>(`/api/playbook/`, signal).then((playbooks) =>
    (playbooks ?? []).map(dropUnsetDates),
  );

export const getPlaybookById = (playbookId: string, signal?: AbortSignal) =>
  fetchFromApi<Playbook>(
    `/api/playbook/${encodeURIComponent(playbookId)}`,
    signal,
  ).then(dropUnsetDates);

export const createPlaybook = (playbook: Partial<Playbook>) =>
  mutationToApi<Playbook>(
    HttpMutationMethod.POST,
    `/api/playbook/`,
    playbook,
  ).then(dropUnsetDates);

export const updatePlaybook = (playbookId: string, patch: Partial<Playbook>) =>
  mutationToApi<Playbook>(
    HttpMutationMethod.PUT,
    `/api/playbook/${encodeURIComponent(playbookId)}`,
    patch,
  ).then(dropUnsetDates);

export const deletePlaybook = (playbookId: string) =>
  deleteToApi(`/api/playbook/${encodeURIComponent(playbookId)}`);
