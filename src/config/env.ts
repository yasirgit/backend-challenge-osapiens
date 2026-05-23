/**
 * Centralised runtime configuration. Reads from environment variables with
 * sensible defaults so the application can boot out-of-the-box.
 */
export interface AppConfig {
  port: number;
  workerPollIntervalMs: number;
  workflowYamlPath: string;
}

function readNumber(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export const config: AppConfig = {
  port: readNumber("PORT", 3000),
  workerPollIntervalMs: readNumber("WORKER_POLL_INTERVAL_MS", 1500),
  workflowYamlPath:
    process.env.WORKFLOW_YAML_PATH ?? "src/workflows/example_workflow.yml",
};
