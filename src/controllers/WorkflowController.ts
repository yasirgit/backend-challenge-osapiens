import type { Request, Response } from "express";
import type { WorkflowService } from "../services/WorkflowService";
import type {
  WorkflowResultsResponse,
  WorkflowStatusResponse,
} from "../dtos/workflow.dto";
import type { WorkflowIdParam } from "../validation/schemas";

/**
 * HTTP layer for `GET /workflow/:id/status` and `GET /workflow/:id/results`.
 *
 * The `:id` path parameter is validated upstream to be a UUID, so the
 * controller and service can rely on it being well-formed.
 */
export class WorkflowController {
  constructor(private readonly workflowService: WorkflowService) {}

  getStatus = async (
    req: Request<WorkflowIdParam, WorkflowStatusResponse>,
    res: Response<WorkflowStatusResponse>
  ): Promise<void> => {
    const response = await this.workflowService.getStatus(req.params.id);
    res.status(200).json(response);
  };

  getResults = async (
    req: Request<WorkflowIdParam, WorkflowResultsResponse>,
    res: Response<WorkflowResultsResponse>
  ): Promise<void> => {
    const response = await this.workflowService.getResults(req.params.id);
    res.status(200).json(response);
  };
}
