import type { UseQueryResult } from "@tanstack/react-query";
import type { ReactNode } from "react";

import { getErrorFromApiResponse } from "@/api/utils";

import { Button } from "./Button";
import { CenteredCardContent } from "./Containers";
import { Spinner } from "./Spinner";
import { Text } from "./Typography";
import { ThemeSize } from "./utils";

export type Loadable = Pick<
  UseQueryResult<unknown, unknown>,
  "isLoading" | "isError" | "error" | "refetch"
>;

/** The error message of a failed query, with a retry button. */
export function QueryError({
  query,
  fallback,
}: {
  query: Loadable;
  fallback: string;
}) {
  return (
    <Text>
      {getErrorFromApiResponse(query.error).message || fallback}{" "}
      <Button
        $size={ThemeSize.Small}
        $ghost
        onClick={() => void query.refetch()}
      >
        Try again
      </Button>
    </Text>
  );
}

/** Shows a spinner while the query loads, its error if it failed, and otherwise the children. */
export function QueryState({
  query,
  errorMessage,
  size = ThemeSize.Medium,
  children,
}: {
  query: Loadable;
  errorMessage: string;
  size?: ThemeSize;
  children?: ReactNode;
}) {
  if (query.isLoading)
    return (
      <CenteredCardContent>
        <Spinner $size={size} />
      </CenteredCardContent>
    );
  if (query.isError)
    return <QueryError query={query} fallback={errorMessage} />;
  return <>{children}</>;
}
