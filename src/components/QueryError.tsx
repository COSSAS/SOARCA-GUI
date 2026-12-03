import type { UseQueryResult } from "@tanstack/react-query";

import { getErrorFromApiResponse } from "@/api/utils";

import { Button } from "./Button";
import { Text } from "./Typography";
import { ThemeSize } from "./utils";

/** The error message of a failed query, with a retry button. */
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
    <Text>
      {getErrorFromApiResponse(query.error).message || fallback}{" "}
      <Button
        type="button"
        $size={ThemeSize.Small}
        $ghost
        disabled={query.isFetching}
        onClick={() => void query.refetch()}
      >
        Try again
      </Button>
    </Text>
  );
}
