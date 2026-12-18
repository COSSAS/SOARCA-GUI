import { queryOptions, skipToken } from "@tanstack/react-query";
import { SoarcaApiPlaybookExecutionStatus } from "@/enums";
import { getReporterState, getReportOfExecutionById } from "./reporter";

const pollInterval = (error: Error | null) => (error ? 10_000 : 1_000);

export const reporterQueries = {
  list: () =>
    queryOptions({
      queryKey: ["monitoring"],
      queryFn: ({ signal }) => getReporterState(signal),
      refetchInterval: ({ state }) => pollInterval(state.error),
    }),
  detail: (executionId?: string) =>
    queryOptions({
      queryKey: ["report", executionId],
      queryFn: executionId
        ? ({ signal }) => getReportOfExecutionById(executionId, signal)
        : skipToken,
      staleTime: 1_000,
      retry: false,
      refetchInterval: ({ state }) =>
        state.data?.status === SoarcaApiPlaybookExecutionStatus.ONGOING
          ? pollInterval(state.error)
          : false,
    }),
};
