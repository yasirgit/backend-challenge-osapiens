import { Router } from "express";
import type { DataSource } from "typeorm";
import { WorkflowService } from "../services/WorkflowService";
import { WorkflowController } from "../controllers/WorkflowController";
import { asyncHandler } from "../middleware/asyncHandler";
import { validate } from "../validation/validate";
import { WorkflowIdParamSchema } from "../validation/schemas";

/**
 * Wires up the read-only `/workflow` resource.
 *   GET /workflow/:id/status   -> WorkflowController.getStatus
 *   GET /workflow/:id/results  -> WorkflowController.getResults
 */
export function createWorkflowRouter(dataSource: DataSource): Router {
  const router = Router();
  const workflowService = new WorkflowService(dataSource);
  const controller = new WorkflowController(workflowService);

  router.get(
    "/:id/status",
    validate(WorkflowIdParamSchema, "params"),
    asyncHandler(controller.getStatus)
  );

  router.get(
    "/:id/results",
    validate(WorkflowIdParamSchema, "params"),
    asyncHandler(controller.getResults)
  );

  return router;
}
