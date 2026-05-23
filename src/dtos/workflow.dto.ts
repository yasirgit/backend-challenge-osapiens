import type { WorkflowStatusValue } from "../types/WorkflowStatus";
import type { TaskStatusValue } from "../types/TaskStatus";

/**
 * Lightweight summary returned by `GET /workflow/:id/status`.
 */
export interface WorkflowStatusResponse {
  workflowId: string;
  status: WorkflowStatusValue;
  completedTasks: number;
  totalTasks: number;
}

/**
 * Per-task entry returned in the aggregated `finalResult` payload.
 */
export interface WorkflowTaskSummary {
  taskId: string;
  type: string;
  status: TaskStatusValue;
  output: unknown | null;
  error?: string;
}

/**
 * Aggregated final result attached to a completed/failed workflow.
 */
export interface WorkflowFinalResult {
  tasks: WorkflowTaskSummary[];
  summary: {
    total: number;
    completed: number;
    failed: number;
  };
}

/**
 * Response returned by `GET /workflow/:id/results`.
 */
export interface WorkflowResultsResponse {
  workflowId: string;
  status: WorkflowStatusValue;
  finalResult: WorkflowFinalResult;
}
