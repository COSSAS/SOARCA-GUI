import { queryOptions } from "@tanstack/react-query";
import { getPingStatus, getSystemStatus } from "./status";

export const statusQueries = {
  ping: () =>
    queryOptions({
      queryKey: ["status", "ping"],
      queryFn: ({ signal }) => getPingStatus(signal),
      retry: 1,
      retryDelay: 500,
      refetchInterval: 5_000,
    }),
  system: () =>
    queryOptions({
      queryKey: ["status", "system"],
      queryFn: ({ signal }) => getSystemStatus(signal),
      refetchInterval: 5_000,
    }),
};
