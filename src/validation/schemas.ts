import { z } from "zod";

/**
 * Single ring of polygon coordinates: at minimum 4 positions (first equals
 * last per GeoJSON spec). We only enforce structural validity here; turf
 * does the geometric validation.
 */
const PositionSchema = z.tuple([z.number(), z.number()]);
const LinearRingSchema = z.array(PositionSchema).min(4);

const PolygonSchema = z.object({
  type: z.literal("Polygon"),
  coordinates: z.array(LinearRingSchema).min(1),
});

export const CreateAnalysisSchema = z.object({
  clientId: z.string().min(1, "clientId must be a non-empty string"),
  geoJson: PolygonSchema,
});
export type CreateAnalysisInput = z.infer<typeof CreateAnalysisSchema>;

export const WorkflowIdParamSchema = z.object({
  id: z.string().uuid("Workflow id must be a valid UUID"),
});
export type WorkflowIdParam = z.infer<typeof WorkflowIdParamSchema>;
