import { queryOptions, skipToken } from "@tanstack/react-query";
import { getStepManualData } from "./manual";

export const manualQueries = {
  step: (executionId?: string, stepId?: string) =>
    queryOptions({
      queryKey: ["manual", executionId, stepId],
      queryFn:
        executionId && stepId
          ? ({ signal }) => getStepManualData(executionId, stepId, signal)
          : skipToken,
    }),
};
