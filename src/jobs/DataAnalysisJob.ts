import booleanWithin from "@turf/boolean-within";
import type { Feature, MultiPolygon, Polygon } from "geojson";
import type { Job } from "./Job";
import type { Task } from "../models/Task";
import type { DataAnalysisOutput } from "../types/JobOutput";
import { BadRequestError } from "../errors/BadRequestError";
import countryMapping from "../data/world_data.json";

interface CountryFeature extends Feature<Polygon | MultiPolygon> {
  properties: { name: string } & Record<string, unknown>;
}

interface CountryFeatureCollection {
  features: CountryFeature[];
}

const COUNTRIES = countryMapping as unknown as CountryFeatureCollection;

/**
 * Determines which country contains the polygon supplied with the task.
 *
 * Linear scan over countries — the dataset is small enough that the
 * @turf/boolean-within call dominates, and turf itself performs a fast
 * bbox prefilter internally. Optimising further would require building
 * a spatial index (e.g. RBush), which is out of scope here.
 */
export class DataAnalysisJob implements Job<DataAnalysisOutput> {
  public readonly type = "analysis";

  async run(task: Task): Promise<DataAnalysisOutput> {
    let inputGeometry: Feature<Polygon>;
    try {
      const parsed = JSON.parse(task.geoJson) as Polygon | Feature<Polygon>;
      inputGeometry =
        "type" in parsed && parsed.type === "Feature"
          ? parsed
          : { type: "Feature", properties: {}, geometry: parsed as Polygon };
    } catch {
      throw new BadRequestError("Task geoJson is not valid JSON");
    }

    for (const countryFeature of COUNTRIES.features) {
      const geometryType = countryFeature.geometry.type;
      if (geometryType !== "Polygon" && geometryType !== "MultiPolygon") {
        continue;
      }
      if (booleanWithin(inputGeometry, countryFeature)) {
        return { country: countryFeature.properties.name };
      }
    }

    return { country: null };
  }
}
