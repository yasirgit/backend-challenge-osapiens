import fs from "fs";
import path from "path";
import yaml from "js-yaml";

/**
 * Loads the OpenAPI document from `openapi.yaml` at the project root.
 * Resolved relative to `process.cwd()` so it works with both `ts-node` and
 * compiled output as long as the server is started from the repo root.
 */
export function loadOpenApiDocument(): Record<string, unknown> {
  const openapiPath = path.join(process.cwd(), "openapi.yaml");
  const raw = fs.readFileSync(openapiPath, "utf8");
  const doc = yaml.load(raw);
  if (!doc || typeof doc !== "object") {
    throw new Error("openapi.yaml is empty or malformed");
  }
  return doc as Record<string, unknown>;
}
