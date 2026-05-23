import { describe, it, expect, beforeEach, afterEach } from "vitest";
import type { DataSource } from "typeorm";
import { ReportGenerationJob } from "../../src/jobs/ReportGenerationJob";
import { Task } from "../../src/models/Task";
import { Workflow } from "../../src/models/Workflow";
import { TaskStatus } from "../../src/types/TaskStatus";
import { WorkflowStatus } from "../../src/types/WorkflowStatus";
import { BadRequestError } from "../../src/errors/BadRequestError";
import { createTestDataSource } from "./testHelpers";

describe("ReportGenerationJob", () => {
  let dataSource: DataSource;

  beforeEach(async () => {
    dataSource = await createTestDataSource();
  });

  afterEach(async () => {
    await dataSource.destroy();
  });

  async function seedWorkflowWithTasks(
    tasksData: Array<Partial<Task> & { stepNumber: number; taskType: string }>
  ): Promise<{ workflow: Workflow; tasks: Task[] }> {
    const workflowRepo = dataSource.getRepository(Workflow);
    const taskRepo = dataSource.getRepository(Task);
    const workflow = await workflowRepo.save(
      workflowRepo.create({
        clientId: "c",
        status: WorkflowStatus.InProgress,
      })
    );
    const tasks = await taskRepo.save(
      tasksData.map((t) =>
        taskRepo.create({
          clientId: "c",
          geoJson: "{}",
          status: TaskStatus.Completed,
          ...t,
          workflow,
        })
      )
    );
    return { workflow, tasks };
  }

  it("aggregates outputs of preceding tasks and excludes itself", async () => {
    const { workflow, tasks } = await seedWorkflowWithTasks([
      {
        stepNumber: 1,
        taskType: "polygonArea",
        status: TaskStatus.Completed,
        output: JSON.stringify({ areaSqMeters: 100 }),
      },
      {
        stepNumber: 2,
        taskType: "analysis",
        status: TaskStatus.Completed,
        output: JSON.stringify({ country: "Brazil" }),
      },
      {
        stepNumber: 3,
        taskType: "reportGeneration",
        status: TaskStatus.InProgress,
      },
    ]);

    const reportTask = tasks.find((t) => t.taskType === "reportGeneration")!;
    reportTask.workflow = workflow;

    const job = new ReportGenerationJob();
    const result = await job.run(reportTask, {
      dataSource,
      dependencyOutput: null,
    });

    expect(result.workflowId).toBe(workflow.workflowId);
    expect(result.tasks).toHaveLength(2);
    expect(result.tasks[0]).toMatchObject({
      type: "polygonArea",
      status: TaskStatus.Completed,
      output: { areaSqMeters: 100 },
    });
    expect(result.tasks[1]).toMatchObject({
      type: "analysis",
      output: { country: "Brazil" },
    });
    expect(result.finalReport).toContain("2 task output(s)");
    expect(result.tasks.find((t) => t.type === "reportGeneration")).toBeUndefined();
  });

  it("orders entries by stepNumber regardless of DB row order", async () => {
    const { workflow, tasks } = await seedWorkflowWithTasks([
      { stepNumber: 3, taskType: "third", output: JSON.stringify({ n: 3 }) },
      { stepNumber: 1, taskType: "first", output: JSON.stringify({ n: 1 }) },
      { stepNumber: 2, taskType: "second", output: JSON.stringify({ n: 2 }) },
      { stepNumber: 4, taskType: "reportGeneration", status: TaskStatus.InProgress },
    ]);
    const reportTask = tasks.find((t) => t.taskType === "reportGeneration")!;
    reportTask.workflow = workflow;

    const job = new ReportGenerationJob();
    const result = await job.run(reportTask, {
      dataSource,
      dependencyOutput: null,
    });

    expect(result.tasks.map((t) => t.type)).toEqual(["first", "second", "third"]);
  });

  it("includes the error string for failed siblings", async () => {
    const { workflow, tasks } = await seedWorkflowWithTasks([
      {
        stepNumber: 1,
        taskType: "polygonArea",
        status: TaskStatus.Failed,
        errorMessage: "boom",
      },
      {
        stepNumber: 2,
        taskType: "reportGeneration",
        status: TaskStatus.InProgress,
      },
    ]);
    const reportTask = tasks.find((t) => t.taskType === "reportGeneration")!;
    reportTask.workflow = workflow;

    const job = new ReportGenerationJob();
    const result = await job.run(reportTask, {
      dataSource,
      dependencyOutput: null,
    });

    expect(result.tasks[0]).toMatchObject({
      type: "polygonArea",
      status: TaskStatus.Failed,
      error: "boom",
      output: null,
    });
    expect(result.finalReport).toContain("1 task(s) failed");
  });

  it("throws when the task is not attached to a workflow", async () => {
    const job = new ReportGenerationJob();
    const orphan = new Task();
    orphan.taskType = "reportGeneration";
    orphan.taskId = "orphan";
    await expect(
      job.run(orphan, { dataSource, dependencyOutput: null })
    ).rejects.toThrow(BadRequestError);
  });
});
