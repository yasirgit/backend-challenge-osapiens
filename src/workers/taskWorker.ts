import type { DataSource } from "typeorm";
import { Task } from "../models/Task";
import { TaskRunner } from "./taskRunner";
import { TaskStatus } from "../types/TaskStatus";
import { WorkflowFinalizer } from "../services/WorkflowFinalizer";
import { config } from "../config/env";

/**
 * Background poller that picks up queued tasks and hands them to the runner.
 *
 * Readiness rule (executed in SQL, not in JS):
 *   status = 'queued'
 *   AND (dependencyId IS NULL OR dependency.status = 'completed')
 *
 * Cascade-failure rule: if a queued task's dependency is in `failed`, we
 * mark the dependent task `failed` immediately (without invoking its job).
 *
 * The poll interval is configurable via `WORKER_POLL_INTERVAL_MS`.
 */
export async function taskWorker(dataSource: DataSource): Promise<void> {
  const taskRepository = dataSource.getRepository(Task);
  const runner = new TaskRunner(dataSource, taskRepository);
  const finalizer = new WorkflowFinalizer(dataSource);

  // Loop forever — broken only by process termination.
  // eslint-disable-next-line no-constant-condition
  while (true) {
    try {
      await failPendingTasksWithFailedDependency(dataSource, finalizer);

      const readyTask = await fetchNextReadyTask(dataSource);
      if (readyTask) {
        await runner.run(readyTask);
        continue;
      }
    } catch (error) {
      console.error("[worker] iteration failed:", error);
    }

    await new Promise((resolve) =>
      setTimeout(resolve, config.workerPollIntervalMs)
    );
  }
}

/**
 * Returns the next queued task whose dependency (if any) is completed.
 * Loads the `workflow` relation so the runner can reconcile workflow state.
 */
async function fetchNextReadyTask(dataSource: DataSource): Promise<Task | null> {
  const taskRepository = dataSource.getRepository(Task);
  // `leftJoinAndSelect` (not just `leftJoin`) on `dependency` so the
  // resolved dependency entity — including its `output` — is materialised
  // onto the returned Task and made available to the job.
  return taskRepository
    .createQueryBuilder("task")
    .leftJoinAndSelect("task.workflow", "workflow")
    .leftJoinAndSelect("task.dependency", "dep")
    .where("task.status = :queued", { queued: TaskStatus.Queued })
    .andWhere(
      "(task.dependencyId IS NULL OR dep.status = :completed)",
      { completed: TaskStatus.Completed }
    )
    .orderBy("task.stepNumber", "ASC")
    .getOne();
}

/**
 * Eagerly marks tasks as `failed` when their dependency has failed. This
 * prevents the workflow from being permanently stuck and unblocks the
 * finalizer so it can transition the workflow to `failed`.
 */
async function failPendingTasksWithFailedDependency(
  dataSource: DataSource,
  finalizer: WorkflowFinalizer
): Promise<void> {
  const taskRepository = dataSource.getRepository(Task);
  const cascadeCandidates = await taskRepository
    .createQueryBuilder("task")
    .leftJoinAndSelect("task.workflow", "workflow")
    .leftJoin("task.dependency", "dep")
    .where("task.status = :queued", { queued: TaskStatus.Queued })
    .andWhere("dep.status = :failed", { failed: TaskStatus.Failed })
    .getMany();

  if (cascadeCandidates.length === 0) return;

  for (const task of cascadeCandidates) {
    task.status = TaskStatus.Failed;
    task.errorMessage = "Cascaded failure: dependency task failed";
    task.progress = null;
    task.output = null;
  }
  await taskRepository.save(cascadeCandidates);

  const workflowIds = new Set<string>();
  for (const task of cascadeCandidates) {
    if (task.workflow?.workflowId) workflowIds.add(task.workflow.workflowId);
  }
  for (const workflowId of workflowIds) {
    await finalizer.reconcile(workflowId);
  }
}
