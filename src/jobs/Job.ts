import type { DataSource } from "typeorm";
import type { Task } from "../models/Task";

/**
 * Context made available to every job at execution time. We pass the
 * DataSource (rather than a specific repository) so jobs that need to query
 * related entities (e.g. ReportGenerationJob) can do so without the runner
 * having to know each job's data requirements ahead of time.
 *
 * `dependencyOutput` is the deserialised `output` of the task this task
 * depends on (or `null` if there is no dependency / it produced no output).
 * It is provided pre-parsed so dependent jobs don't need to repeat the
 * `JSON.parse` boilerplate.
 */
export interface JobContext {
  dataSource: DataSource;
  dependencyOutput: unknown | null;
}

/**
 * Generic Job contract. Each job declares the precise shape of its output
 * so callers (TaskRunner, ReportGenerationJob, finalResult aggregator)
 * can interact with it in a strictly typed manner — no `any`.
 */
export interface Job<TOutput = unknown> {
  readonly type: string;
  run(task: Task, context: JobContext): Promise<TOutput>;
}
