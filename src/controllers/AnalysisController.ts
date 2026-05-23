import type { Request, Response } from "express";
import type { AnalysisService } from "../services/AnalysisService";
import type {
  CreateAnalysisRequest,
  CreateAnalysisResponse,
} from "../dtos/analysis.dto";

/**
 * Thin HTTP layer for `POST /analysis`. By the time we get here the request
 * body has already been parsed and validated by the Zod middleware, so we
 * can type the body directly as `CreateAnalysisRequest`.
 */
export class AnalysisController {
  constructor(private readonly analysisService: AnalysisService) {}

  create = async (
    req: Request<unknown, CreateAnalysisResponse, CreateAnalysisRequest>,
    res: Response<CreateAnalysisResponse>
  ): Promise<void> => {
    const result = await this.analysisService.createAnalysisWorkflow(req.body);
    res.status(202).json(result);
  };
}
