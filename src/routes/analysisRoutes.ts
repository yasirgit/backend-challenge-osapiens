import { Router } from "express";
import type { DataSource } from "typeorm";
import { AnalysisService } from "../services/AnalysisService";
import { AnalysisController } from "../controllers/AnalysisController";
import { asyncHandler } from "../middleware/asyncHandler";
import { validate } from "../validation/validate";
import { CreateAnalysisSchema } from "../validation/schemas";

/**
 * Wires up the `/analysis` resource. We pass the DataSource in so that each
 * router has its own controller/service instances and we avoid hidden
 * module-level singletons that would couple us to the import order.
 */
export function createAnalysisRouter(dataSource: DataSource): Router {
  const router = Router();
  const analysisService = new AnalysisService(dataSource);
  const controller = new AnalysisController(analysisService);

  router.post(
    "/",
    validate(CreateAnalysisSchema, "body"),
    asyncHandler(controller.create)
  );

  return router;
}
