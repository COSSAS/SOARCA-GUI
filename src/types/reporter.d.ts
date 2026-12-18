import type {
  SoarcaApiPlaybookExecutionStatus,
  SoarcaApiStepExecutionStatus,
} from "../enums";
import { Variable } from "./cacao";
import { ISODateString } from "./common";

export type StepExecutionReport = {
  automated_execution?: boolean;
  commands_b64: string[];
  description: string;
  ended: ISODateString;
  executed_by: string;
  execution_id: string;
  name: string;
  started: ISODateString;
  status: SoarcaStepExecutionStatus;
  status_text: string;
  step_id: string;
  variables: Record<string, Variable>;
};

export type SoarcaStepExecutionStatus = `${SoarcaApiStepExecutionStatus}`;

export type PlaybookExecutionReport = {
  description: string;
  ended: ISODateString;
  execution_id: string;
  name: string;
  playbook_id: string;
  request_interval: number;
  started: ISODateString;
  status: SoarcaPlaybookExecutionStatus;
  status_text: string;
  step_results: Record<string, StepExecutionReport>;
  type: string;
};

export type SoarcaPlaybookExecutionStatus =
  `${SoarcaApiPlaybookExecutionStatus}`;
