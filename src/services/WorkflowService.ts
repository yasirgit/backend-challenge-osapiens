import type { DataSource } from "typeorm";
import { Workflow } from "../models/Workflow";
import { TaskStatus } from "../types/TaskStatus";
import type {
  WorkflowFinalResult,
  WorkflowResultsResponse,
  WorkflowStatusResponse,
} from "../dtos/workflow.dto";
import { NotFoundError } from "../errors/NotFoundError";
import { BadRequestError } from "../errors/BadRequestError";
import { WorkflowStatus } from "../types/WorkflowStatus";

/**
 * Read-side service for workflow inspection endpoints.
 *
 * `getStatus` computes counts in a single O(n) pass over the workflow's
 * tasks. `getResults` parses the persisted `finalResult` JSON only if the
 * workflow has reached a terminal state, returning 400 otherwise (per the
 * spec).
 */
export class WorkflowService {
  constructor(private readonly dataSource: DataSource) {}

  async getStatus(workflowId: string): Promise<WorkflowStatusResponse> {
    const workflow = await this.loadWorkflow(workflowId);

    let total = 0;
    let completed = 0;
    for (const task of workflow.tasks) {
      total += 1;
      if (task.status === TaskStatus.Completed) completed += 1;
    }

    return {
      workflowId: workflow.workflowId,
      status: workflow.status,
      completedTasks: completed,
      totalTasks: total,
    };
  }

  async getResults(workflowId: string): Promise<WorkflowResultsResponse> {
    const workflow = await this.loadWorkflow(workflowId);

    if (workflow.status !== WorkflowStatus.Completed) {
      throw new BadRequestError(
        `Workflow ${workflowId} is not yet completed (current status: ${workflow.status})`
      );
    }

    const finalResult = this.parseFinalResult(workflow.finalResult);
    return {
      workflowId: workflow.workflowId,
      status: workflow.status,
      finalResult,
    };
  }

  private async loadWorkflow(workflowId: string): Promise<Workflow> {
    const workflowRepository = this.dataSource.getRepository(Workflow);
    const workflow = await workflowRepository.findOne({
      where: { workflowId },
      relations: ["tasks"],
    });
    if (!workflow) {
      throw new NotFoundError(`Workflow ${workflowId} not found`);
    }
    return workflow;
  }

  private parseFinalResult(raw: string | null | undefined): WorkflowFinalResult {
    if (!raw) {
      return { tasks: [], summary: { total: 0, completed: 0, failed: 0 } };
    }
    try {
      return JSON.parse(raw) as WorkflowFinalResult;
    } catch {
      return { tasks: [], summary: { total: 0, completed: 0, failed: 0 } };
    }
  }
}
