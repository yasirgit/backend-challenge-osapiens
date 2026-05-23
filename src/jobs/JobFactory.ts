import type { Job } from "./Job";
import { DataAnalysisJob } from "./DataAnalysisJob";
import { EmailNotificationJob } from "./EmailNotificationJob";
import { PolygonAreaJob } from "./PolygonAreaJob";
import { ReportGenerationJob } from "./ReportGenerationJob";
import { BadRequestError } from "../errors/BadRequestError";

/**
 * Registry mapping a `taskType` string to a factory producing the
 * corresponding Job implementation. Centralised here so adding a new job
 * only requires editing one file.
 *
 * Lookup is O(1) via plain object key access.
 */
const jobRegistry: Record<string, () => Job> = {
  analysis: () => new DataAnalysisJob(),
  notification: () => new EmailNotificationJob(),
  polygonArea: () => new PolygonAreaJob(),
  reportGeneration: () => new ReportGenerationJob(),
};

export function getJobForTaskType(taskType: string): Job {
  const factory = jobRegistry[taskType];
  if (!factory) {
    throw new BadRequestError(`No job registered for task type: ${taskType}`);
  }
  return factory();
}

export function isKnownTaskType(taskType: string): boolean {
  return Object.prototype.hasOwnProperty.call(jobRegistry, taskType);
}
