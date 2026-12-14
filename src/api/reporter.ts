import { PlaybookExecutionReport } from "@/types";
import { fetchFromApi, isUnsetDate } from "./utils";

// Running executions and steps have no end date yet. The pages show an empty
// end date as not ended.
const clearUnsetEnd = <T extends { ended: string }>(report: T): T =>
  isUnsetDate(report.ended) ? { ...report, ended: "" } : report;

const clearUnsetEnds = (
  report: PlaybookExecutionReport,
): PlaybookExecutionReport => ({
  ...clearUnsetEnd(report),
  step_results: Object.fromEntries(
    Object.entries(report.step_results ?? {}).map(([key, step]) => [
      key,
      clearUnsetEnd(step),
    ]),
  ),
});

export const getReporterState = (signal?: AbortSignal) =>
  fetchFromApi<PlaybookExecutionReport[]>(`/api/reporter/`, signal).then(
    (reports) => reports.map(clearUnsetEnds),
  );

export const getReportOfExecutionById = (
  executionId: string,
  signal?: AbortSignal,
) =>
  fetchFromApi<PlaybookExecutionReport>(
    `/api/reporter/${encodeURIComponent(executionId)}`,
    signal,
  ).then(clearUnsetEnds);
