import type { DataSource, Repository } from "typeorm";
import { Task } from "../models/Task";
import { Result } from "../models/Result";
import { getJobForTaskType } from "../jobs/JobFactory";
import { TaskStatus } from "../types/TaskStatus";
import { WorkflowFinalizer } from "../services/WorkflowFinalizer";

/**
 * Executes a single task end-to-end:
 *  1. Marks the task `in_progress`.
 *  2. Invokes the registered Job for the task type.
 *  3. Persists the job's output (both on Task.output for fast reads and as a
 *     row in `results`).
 *  4. Updates the task to `completed` (or `failed` on error).
 *  5. Asks the WorkflowFinalizer to re-evaluate the workflow state.
 *
 * The runner intentionally does NOT decide whether a task is ready to run —
 * that responsibility lives in the worker query so the runner stays focused
 * on execution.
 */
export class TaskRunner {
  private readonly finalizer: WorkflowFinalizer;

  constructor(
    private readonly dataSource: DataSource,
    private readonly taskRepository: Repository<Task>
  ) {
    this.finalizer = new WorkflowFinalizer(dataSource);
  }

  async run(task: Task): Promise<void> {
    task.status = TaskStatus.InProgress;
    task.progress = "starting job...";
    task.errorMessage = null;
    await this.taskRepository.save(task);

    const job = getJobForTaskType(task.taskType);
    const resultRepository = this.dataSource.getRepository(Result);

    try {
      console.log(`[runner] Running ${task.taskType} for task ${task.taskId}`);
      const dependencyOutput = parseDependencyOutput(task);
      const jobOutput = await job.run(task, {
        dataSource: this.dataSource,
        dependencyOutput,
      });

      const serialisedOutput = JSON.stringify(jobOutput ?? null);

      const result = resultRepository.create({
        taskId: task.taskId,
        data: serialisedOutput,
      });
      const savedResult = await resultRepository.save(result);

      task.output = serialisedOutput;
      task.resultId = savedResult.resultId;
      task.status = TaskStatus.Completed;
      task.progress = null;
      await this.taskRepository.save(task);
      console.log(
        `[runner] Completed ${task.taskType} for task ${task.taskId}`
      );
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unknown error";
      console.error(
        `[runner] Failed ${task.taskType} for task ${task.taskId}: ${message}`
      );

      task.status = TaskStatus.Failed;
      task.errorMessage = message;
      task.progress = null;
      task.output = null;
      await this.taskRepository.save(task);
    }

    if (task.workflow?.workflowId) {
      await this.finalizer.reconcile(task.workflow.workflowId);
    }
  }
}

/**
 * Returns the dependency task's stored output, pre-parsed for convenience.
 * Lives at module scope so it stays a pure, testable helper.
 */
function parseDependencyOutput(task: Task): unknown | null {
  const raw = task.dependency?.output;
  if (raw === null || raw === undefined || raw === "") return null;
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return raw;
  }
}
