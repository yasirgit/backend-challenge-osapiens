import type { TaskStatusValue } from "./TaskStatus";

/**
 * Output produced by `PolygonAreaJob`.
 * Stored on Task.output as JSON.
 */
export interface PolygonAreaOutput {
  areaSqMeters: number;
}

/**
 * Output produced by `DataAnalysisJob`.
 * Identifies the country that contains the input polygon (or a sentinel when
 * none does).
 */
export interface DataAnalysisOutput {
  country: string | null;
}

/**
 * A single task entry inside a report.
 */
export interface ReportTaskEntry {
  taskId: string;
  type: string;
  status: TaskStatusValue;
  output: unknown | null;
  error?: string;
}

/**
 * Output produced by `ReportGenerationJob`.
 */
export interface ReportOutput {
  workflowId: string;
  tasks: ReportTaskEntry[];
  finalReport: string;
}

/**
 * Output produced by `EmailNotificationJob`.
 */
export interface EmailNotificationOutput {
  delivered: boolean;
}
