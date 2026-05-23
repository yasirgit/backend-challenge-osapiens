import path from "path";
import type { DataSource } from "typeorm";
import type { Polygon } from "geojson";
import { WorkflowFactory } from "../workflows/WorkflowFactory";
import type {
  CreateAnalysisRequest,
  CreateAnalysisResponse,
} from "../dtos/analysis.dto";
import { config } from "../config/env";

/**
 * Business logic for `POST /analysis`. Owns the call into WorkflowFactory and
 * formats the response in the DTO contract expected by the frontend.
 */
export class AnalysisService {
  private readonly workflowFactory: WorkflowFactory;
  private readonly workflowYamlAbsolutePath: string;

  constructor(dataSource: DataSource) {
    this.workflowFactory = new WorkflowFactory(dataSource);
    this.workflowYamlAbsolutePath = path.resolve(
      process.cwd(),
      config.workflowYamlPath
    );
  }

  async createAnalysisWorkflow(
    input: CreateAnalysisRequest
  ): Promise<CreateAnalysisResponse> {
    const geoJsonString = JSON.stringify(input.geoJson satisfies Polygon);
    const workflow = await this.workflowFactory.createWorkflowFromYAML(
      this.workflowYamlAbsolutePath,
      input.clientId,
      geoJsonString
    );

    return {
      workflowId: workflow.workflowId,
      message: "Workflow created and tasks queued from YAML definition.",
    };
  }
}
