import type { UseQueryResult } from "@tanstack/react-query";

import { getErrorFromApiResponse } from "@/api/utils";

import { Notice } from "./Notice";

/** A failed query as a warning card with a retry button. */
export function QueryError({
  query,
  fallback,
}: {
  query: Pick<
    UseQueryResult<unknown, unknown>,
    "error" | "isFetching" | "refetch"
  >;
  fallback: string;
}) {
  return (
    <Notice
      message={getErrorFromApiResponse(query.error).message || fallback}
      onRetry={() => void query.refetch()}
      retrying={query.isFetching}
    />
  );
}
