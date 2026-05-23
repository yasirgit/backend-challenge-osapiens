import type { Polygon } from "geojson";

/**
 * Body accepted by `POST /analysis`.
 */
export interface CreateAnalysisRequest {
  clientId: string;
  geoJson: Polygon;
}

/**
 * Response returned after a workflow has been created and its tasks queued.
 */
export interface CreateAnalysisResponse {
  workflowId: string;
  message: string;
}
