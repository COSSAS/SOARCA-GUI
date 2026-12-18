import { queryOptions } from "@tanstack/react-query";
import { loadAuthConfig } from "./config";
import { loadSession } from "./session";

export const authQueries = {
  session: () =>
    queryOptions({
      queryKey: ["auth", "session"],
      queryFn: ({ signal }) => loadSession(signal),
      retry: false,
      staleTime: 30_000,
    }),
  config: () =>
    queryOptions({
      queryKey: ["auth", "config"],
      queryFn: ({ signal }) => loadAuthConfig(signal),
      retry: false,
    }),
};
