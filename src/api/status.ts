import { Status } from "@/types";
import { fetchFromApi } from "./utils";

export const getPingStatus = async (signal?: AbortSignal) => {
  const response = await fetch("/api/status/ping", { signal });
  if (!response.ok)
    throw new Error(`HTTP ${response.status}: ${response.statusText}`);
  return response.text();
};

export const getSystemStatus = (signal?: AbortSignal) =>
  fetchFromApi<Status>(`/api/status/`, signal);
