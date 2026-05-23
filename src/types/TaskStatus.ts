/**
 * Lifecycle of a Task as it flows through the worker.
 *
 * Lives in `types/` rather than `workers/` so entities (Task) can import it
 * without creating a circular dependency with the runner.
 */
export enum TaskStatus {
  Queued = "queued",
  InProgress = "in_progress",
  Completed = "completed",
  Failed = "failed",
}

export type TaskStatusValue = `${TaskStatus}`;
