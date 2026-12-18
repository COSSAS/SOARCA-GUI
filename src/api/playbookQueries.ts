import { queryOptions } from "@tanstack/react-query";

import { getPlaybookById, getPlaybooks } from "./playbooks";

/** Every component that reads playbooks uses these, so keys and caching match. */
export const playbookQueries = {
  list: () =>
    queryOptions({
      queryKey: ["playbooks", "list"],
      queryFn: ({ signal }) => getPlaybooks(signal),
    }),
  detail: (playbookId: string) =>
    queryOptions({
      queryKey: ["playbooks", "detail", playbookId],
      queryFn: ({ signal }) => getPlaybookById(playbookId, signal),
      enabled: !!playbookId,
    }),
};
