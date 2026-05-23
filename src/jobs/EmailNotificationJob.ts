import type { Job } from "./Job";
import type { Task } from "../models/Task";
import type { EmailNotificationOutput } from "../types/JobOutput";

/**
 * Stub job that simulates sending an email notification. Returns a
 * structured result so it can be aggregated by the report job.
 */
export class EmailNotificationJob implements Job<EmailNotificationOutput> {
  public readonly type = "notification";

  async run(task: Task): Promise<EmailNotificationOutput> {
    console.log(`Sending email notification for task ${task.taskId}...`);
    await new Promise((resolve) => setTimeout(resolve, 250));
    return { delivered: true };
  }
}
