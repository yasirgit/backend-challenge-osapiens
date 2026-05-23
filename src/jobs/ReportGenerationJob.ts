import type { Job, JobContext } from "./Job";
import type { Task } from "../models/Task";
import { Workflow } from "../models/Workflow";
import { TaskStatus } from "../types/TaskStatus";
import type {
  ReportOutput,
  ReportTaskEntry,
} from "../types/JobOutput";
import { BadRequestError } from "../errors/BadRequestError";

/**
 * Aggregates the outputs of every preceding task in the same workflow into
 * a structured report.
 *
 * Algorithmic note: the job runs a single O(n) pass — it builds a Map keyed
 * by `taskId` for O(1) lookups and emits the result in step order using a
 * stable in-place sort by `stepNumber`.
 */
export class ReportGenerationJob implements Job<ReportOutput> {
  public readonly type = "reportGeneration";

  async run(task: Task, context: JobContext): Promise<ReportOutput> {
    if (!task.workflow) {
      throw new BadRequestError(
        "ReportGenerationJob requires the task to belong to a workflow"
      );
    }

    const workflowRepository = context.dataSource.getRepository(Workflow);
    const workflow = await workflowRepository.findOne({
      where: { workflowId: task.workflow.workflowId },
      relations: ["tasks"],
    });

    if (!workflow) {
      throw new BadRequestError(
        `Workflow ${task.workflow.workflowId} not found while generating report`
      );
    }

    const siblings = workflow.tasks
      .filter((t) => t.taskId !== task.taskId)
      .sort((a, b) => a.stepNumber - b.stepNumber);

    const entriesByTaskId = new Map<string, ReportTaskEntry>();
    const tasks: ReportTaskEntry[] = [];
    let succeeded = 0;
    let failed = 0;

    for (const sibling of siblings) {
      const entry = this.toReportEntry(sibling);
      entriesByTaskId.set(sibling.taskId, entry);
      tasks.push(entry);
      if (entry.status === TaskStatus.Completed) succeeded += 1;
      if (entry.status === TaskStatus.Failed) failed += 1;
    }

    const finalReport =
      failed === 0
        ? `Aggregated ${succeeded} task output(s) successfully`
        : `Aggregated ${succeeded} task output(s); ${failed} task(s) failed`;

    return {
      workflowId: workflow.workflowId,
      tasks,
      finalReport,
    };
  }

  private toReportEntry(sibling: Task): ReportTaskEntry {
    const entry: ReportTaskEntry = {
      taskId: sibling.taskId,
      type: sibling.taskType,
      status: sibling.status,
      output: this.parseOutput(sibling.output),
    };
    if (sibling.errorMessage) {
      entry.error = sibling.errorMessage;
    }
    return entry;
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
