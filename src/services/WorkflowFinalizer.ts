import type { DataSource } from "typeorm";
import { Workflow } from "../models/Workflow";
import { Task } from "../models/Task";
import { TaskStatus } from "../types/TaskStatus";
import { WorkflowStatus } from "../types/WorkflowStatus";
import type {
  WorkflowFinalResult,
  WorkflowTaskSummary,
} from "../dtos/workflow.dto";

/**
 * Computes derived workflow state — overall status and aggregated finalResult —
 * after a task transition.
 *
 * The whole reconciliation runs in a single O(n) pass over the workflow's
 * tasks: counters are incremented inline, and per-task summaries are built in
 * the same loop. The result is persisted exactly once.
 */
export class WorkflowFinalizer {
  constructor(private readonly dataSource: DataSource) {}

  async reconcile(workflowId: string): Promise<void> {
    const workflowRepository = this.dataSource.getRepository(Workflow);
    const workflow = await workflowRepository.findOne({
      where: { workflowId },
      relations: ["tasks"],
    });
    if (!workflow) return;

    const orderedTasks = [...workflow.tasks].sort(
      (a, b) => a.stepNumber - b.stepNumber
    );

    const taskSummaries: WorkflowTaskSummary[] = [];
    let total = 0;
    let completed = 0;
    let failed = 0;
    let inProgress = 0;
    let queued = 0;

    for (const task of orderedTasks) {
      total += 1;
      const summary = this.toSummary(task);
      taskSummaries.push(summary);
      switch (task.status) {
        case TaskStatus.Completed:
          completed += 1;
          break;
        case TaskStatus.Failed:
          failed += 1;
          break;
        case TaskStatus.InProgress:
          inProgress += 1;
          break;
        case TaskStatus.Queued:
        default:
          queued += 1;
          break;
      }
    }

    const nextStatus = this.deriveWorkflowStatus({
      total,
      completed,
      failed,
      inProgress,
      queued,
    });

    workflow.status = nextStatus;

    if (
      nextStatus === WorkflowStatus.Completed ||
      nextStatus === WorkflowStatus.Failed
    ) {
      const finalResult: WorkflowFinalResult = {
        tasks: taskSummaries,
        summary: { total, completed, failed },
      };
      workflow.finalResult = JSON.stringify(finalResult);
    }

    await workflowRepository.save(workflow);
  }

  private toSummary(task: Task): WorkflowTaskSummary {
    const summary: WorkflowTaskSummary = {
      taskId: task.taskId,
      type: task.taskType,
      status: task.status,
      output: this.parseOutput(task.output),
    };
    if (task.errorMessage) {
      summary.error = task.errorMessage;
    }
    return summary;
  }

  private deriveWorkflowStatus(counts: {
    total: number;
    completed: number;
    failed: number;
    inProgress: number;
    queued: number;
  }): WorkflowStatus {
    const { total, completed, failed, inProgress, queued } = counts;
    if (total === 0) return WorkflowStatus.Initial;
    if (completed + failed === total) {
      return failed > 0 ? WorkflowStatus.Failed : WorkflowStatus.Completed;
    }
    if (inProgress > 0 || completed > 0 || failed > 0) {
      return WorkflowStatus.InProgress;
    }
    return queued === total ? WorkflowStatus.Initial : WorkflowStatus.InProgress;
  }

  private parseOutput(raw: string | null | undefined): unknown | null {
    if (raw === null || raw === undefined || raw === "") return null;
    try {
      return JSON.parse(raw) as unknown;
    } catch {
      return raw;
    }
  }
}
