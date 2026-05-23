import { area } from "@turf/turf";
import type { Feature, Polygon } from "geojson";
import type { Job } from "./Job";
import type { Task } from "../models/Task";
import type { PolygonAreaOutput } from "../types/JobOutput";
import { BadRequestError } from "../errors/BadRequestError";

/**
 * Calculates the area, in square metres, of the polygon attached to the
 * task. Invalid or non-polygon GeoJSON is rejected with a BadRequestError
 * which the TaskRunner translates into a Failed task status.
 */
export class PolygonAreaJob implements Job<PolygonAreaOutput> {
  public readonly type = "polygonArea";

  async run(task: Task): Promise<PolygonAreaOutput> {
    let parsed: unknown;
    try {
      parsed = JSON.parse(task.geoJson);
    } catch {
      throw new BadRequestError("Task geoJson is not valid JSON");
    }

    const feature = this.toPolygonFeature(parsed);
    const areaSqMeters = area(feature);

    if (!Number.isFinite(areaSqMeters) || areaSqMeters < 0) {
      throw new BadRequestError(
        "Failed to compute a finite, non-negative polygon area"
      );
    }

    return { areaSqMeters };
  }

  /**
   * Accepts either a raw Polygon geometry or a wrapping Feature and returns
   * a Feature suitable for @turf/area. Throws if neither shape matches.
   */
  private toPolygonFeature(value: unknown): Feature<Polygon> {
    if (
      value &&
      typeof value === "object" &&
      "type" in value &&
      (value as { type: unknown }).type === "Feature" &&
      "geometry" in value
    ) {
      const feature = value as Feature<Polygon>;
      if (feature.geometry?.type !== "Polygon") {
        throw new BadRequestError(
          "PolygonAreaJob expects a Polygon geometry"
        );
      }
      return feature;
    }

    if (
      value &&
      typeof value === "object" &&
      "type" in value &&
      (value as { type: unknown }).type === "Polygon" &&
      "coordinates" in value
    ) {
      return {
        type: "Feature",
        properties: {},
        geometry: value as Polygon,
      };
    }

    throw new BadRequestError(
      "PolygonAreaJob expects a GeoJSON Polygon or a Feature wrapping one"
    );
  }
}
