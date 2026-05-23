/**
 * Lifecycle of a Workflow, derived from the aggregate status of its tasks.
 *
 * Kept in a dedicated module so both entity classes and the WorkflowFactory
 * can import it without forming a dependency cycle.
 */
export enum WorkflowStatus {
  Initial = "initial",
  InProgress = "in_progress",
  Completed = "completed",
  Failed = "failed",
}

export type WorkflowStatusValue = `${WorkflowStatus}`;
