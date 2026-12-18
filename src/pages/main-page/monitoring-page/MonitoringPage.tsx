import { useQuery } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import {
  IconExclamationCircle,
  IconCheck,
  IconPlayerPlay,
  IconX,
} from "@tabler/icons-react";
import React from "react";
import { useNavigate } from "react-router";

import { getReporterState } from "@/api/reporter";
import {
  Badge,
  CardTitle,
  DataTable,
  HeaderActions,
  Icon,
  Notice,
  QueryError,
  Spinner,
  TableInset,
  TablePage,
  TableToolbar,
} from "@/components";
import { ThemeSize, ThemeVariant } from "@/components/utils";
import { PlaybookExecutionStatus, SoarcaApiStepExecutionStatus } from "@/enums";
import {
  getBadgeVariantFromStatus,
  getPlaybookStatusFromSoarcaStatus,
} from "@/pages/main-page/monitoring-page/utils";
import { PlaybookExecutionReport } from "@/types";
import {
  computeDurationMs,
  formatDateTime,
  formatDuration,
  parseDate,
  PATHS,
} from "@/utils";

interface PlaybookRow {
  id: string;
  name: string;
  started: string;
  durationMs?: number;
  status: PlaybookExecutionStatus;
  hasActionRequired: boolean; // this will indicate if there are ongoing manual actions that require user intervention
}

const hasOngoingManualActions = (report: PlaybookExecutionReport): boolean => {
  const steps = Object.values(report.step_results || {});
  return steps.some(
    (step) =>
      step.automated_execution === false &&
      step.status === SoarcaApiStepExecutionStatus.ONGOING,
  );
};

const toRow = (report: PlaybookExecutionReport): PlaybookRow => ({
  id: report.execution_id,
  name: report.name,
  started: report.started,
  durationMs: computeDurationMs(report.started, report.ended),
  status: getPlaybookStatusFromSoarcaStatus(report.status),
  hasActionRequired: hasOngoingManualActions(report),
});

const columns: ColumnDef<PlaybookRow>[] = [
  { id: "name", accessorKey: "name", header: "Playbook name", size: 4 },
  {
    id: "started",
    accessorFn: (r) => parseDate(r.started)?.getTime() ?? 0,
    header: "Start time",
    size: 3,
    cell: ({ row }) => formatDateTime(row.original.started),
  },
  {
    id: "duration",
    accessorFn: (r) => r.durationMs ?? -1,
    header: "Execution duration",
    size: 2,
    cell: ({ row }) => formatDuration(row.original.durationMs),
  },
  {
    id: "status",
    accessorKey: "status",
    header: "Status",
    size: 2,
    cell: ({ row: { original: r } }) => (
      <Badge
        $variant={getBadgeVariantFromStatus(r.status)}
        title={r.hasActionRequired ? "Manual action(s) needed" : undefined}
      >
        {r.status}
        {r.hasActionRequired && (
          <Icon $icon={IconExclamationCircle} $size={ThemeSize.Small} />
        )}
      </Badge>
    ),
  },
];

export const MonitoringPage: React.FC = () => {
  const navigate = useNavigate();
  const query = useQuery({
    queryKey: ["monitoring"],
    queryFn: ({ signal }) => getReporterState(signal),
    refetchInterval: (q) => (q.state.error ? 10000 : 1000),
  });
  const rows = (query.data ?? []).map(toRow);

  return (
    <TablePage>
      <PlaybooksExecutionsHeader
        rows={query.data !== undefined ? rows : undefined}
      />
      <TableInset>
        {query.isRefetchError && (
          <Notice
            message="Could not refresh executions. The list below may be out of date."
            onRetry={() => void query.refetch()}
            retrying={query.isFetching}
          />
        )}
        {query.isLoading ? (
          <Spinner $size={ThemeSize.Medium} />
        ) : query.isLoadingError ? (
          <QueryError query={query} fallback="Could not load executions" />
        ) : (
          <DataTable
            data={rows}
            columns={columns}
            label="Playbook executions"
            emptyMessage="It looks like nothing is happening..."
            initialSorting={[{ id: "started", desc: true }]}
            getRowId={(r) => r.id}
            minWidth={760}
            onRowClick={(r) =>
              navigate(
                PATHS.MONITORING.DETAIL.replace(
                  ":executionId",
                  encodeURIComponent(r.id),
                ),
              )
            }
          />
        )}
      </TableInset>
    </TablePage>
  );
};

interface PlaybooksExecutionsHeaderProps {
  rows?: PlaybookRow[];
}

const PlaybooksExecutionsHeader: React.FC<PlaybooksExecutionsHeaderProps> = ({
  rows,
}) => {
  const groupedByStatus = rows ? Object.groupBy(rows, (r) => r.status) : {};

  const executedCount =
    groupedByStatus[PlaybookExecutionStatus.Executed]?.length || 0;
  const runningCount =
    groupedByStatus[PlaybookExecutionStatus.Running]?.length || 0;
  const failedCount =
    groupedByStatus[PlaybookExecutionStatus.Failed]?.length || 0;

  return (
    <TableToolbar>
      <CardTitle>Playbook executions</CardTitle>
      {rows && (
        <HeaderActions>
          <Badge $variant={ThemeVariant.Success}>
            <Icon $icon={IconCheck} /> {PlaybookExecutionStatus.Executed}{" "}
            <strong>{executedCount}</strong>
          </Badge>
          <Badge $variant={ThemeVariant.Warning}>
            <Icon $icon={IconPlayerPlay} /> {PlaybookExecutionStatus.Running}{" "}
            <strong>{runningCount}</strong>
          </Badge>
          <Badge $variant={ThemeVariant.Error}>
            <Icon $icon={IconX} /> {PlaybookExecutionStatus.Failed}{" "}
            <strong>{failedCount}</strong>
          </Badge>
        </HeaderActions>
      )}
    </TableToolbar>
  );
};
