import { describe, it, expect, beforeEach, afterEach } from "vitest";
import type { DataSource } from "typeorm";
import { WorkflowFinalizer } from "../../src/services/WorkflowFinalizer";
import { Task } from "../../src/models/Task";
import { Workflow } from "../../src/models/Workflow";
import { TaskStatus } from "../../src/types/TaskStatus";
import { WorkflowStatus } from "../../src/types/WorkflowStatus";
import type { WorkflowFinalResult } from "../../src/dtos/workflow.dto";
import { createTestDataSource } from "./testHelpers";

async function seedWorkflow(
  dataSource: DataSource,
  tasksData: Array<Partial<Task> & { stepNumber: number; taskType: string }>
): Promise<Workflow> {
  const workflowRepo = dataSource.getRepository(Workflow);
  const taskRepo = dataSource.getRepository(Task);
  const workflow = await workflowRepo.save(
    workflowRepo.create({ clientId: "c", status: WorkflowStatus.Initial })
  );
  await taskRepo.save(
    tasksData.map((t) =>
      taskRepo.create({
        clientId: "c",
        geoJson: "{}",
        ...t,
        workflow,
      })
    )
  );
  return workflow;
}

describe("WorkflowFinalizer", () => {
  let dataSource: DataSource;

  beforeEach(async () => {
    dataSource = await createTestDataSource();
  });

  afterEach(async () => {
    await dataSource.destroy();
  });

  it("keeps the workflow in InProgress while at least one task is queued", async () => {
    const wf = await seedWorkflow(dataSource, [
      { stepNumber: 1, taskType: "polygonArea", status: TaskStatus.Completed },
      { stepNumber: 2, taskType: "analysis", status: TaskStatus.Queued },
    ]);

    await new WorkflowFinalizer(dataSource).reconcile(wf.workflowId);

    const fresh = await dataSource
      .getRepository(Workflow)
      .findOneByOrFail({ workflowId: wf.workflowId });
    expect(fresh.status).toBe(WorkflowStatus.InProgress);
    expect(fresh.finalResult).toBeNull();
  });

  it("transitions to Completed and persists finalResult when every task is done", async () => {
    const wf = await seedWorkflow(dataSource, [
      {
        stepNumber: 1,
        taskType: "polygonArea",
        status: TaskStatus.Completed,
        output: JSON.stringify({ areaSqMeters: 42 }),
      },
      {
        stepNumber: 2,
        taskType: "analysis",
        status: TaskStatus.Completed,
        output: JSON.stringify({ country: "X" }),
      },
    ]);

    await new WorkflowFinalizer(dataSource).reconcile(wf.workflowId);

    const fresh = await dataSource
      .getRepository(Workflow)
      .findOneByOrFail({ workflowId: wf.workflowId });
    expect(fresh.status).toBe(WorkflowStatus.Completed);
    expect(fresh.finalResult).not.toBeNull();
    const parsed = JSON.parse(fresh.finalResult!) as WorkflowFinalResult;
    expect(parsed.summary).toEqual({ total: 2, completed: 2, failed: 0 });
    expect(parsed.tasks[0].output).toEqual({ areaSqMeters: 42 });
    expect(parsed.tasks[1].output).toEqual({ country: "X" });
  });

  it("transitions to Failed and includes the error message in the summary", async () => {
    const wf = await seedWorkflow(dataSource, [
      {
        stepNumber: 1,
        taskType: "polygonArea",
        status: TaskStatus.Completed,
        output: JSON.stringify({ areaSqMeters: 42 }),
      },
      {
        stepNumber: 2,
        taskType: "analysis",
        status: TaskStatus.Failed,
        errorMessage: "country lookup failed",
      },
    ]);

    await new WorkflowFinalizer(dataSource).reconcile(wf.workflowId);

    const fresh = await dataSource
      .getRepository(Workflow)
      .findOneByOrFail({ workflowId: wf.workflowId });
    expect(fresh.status).toBe(WorkflowStatus.Failed);
    const parsed = JSON.parse(fresh.finalResult!) as WorkflowFinalResult;
    expect(parsed.summary).toEqual({ total: 2, completed: 1, failed: 1 });
    const failed = parsed.tasks.find((t) => t.status === TaskStatus.Failed)!;
    expect(failed.error).toBe("country lookup failed");
  });

  it("is a no-op for an unknown workflowId", async () => {
    await expect(
      new WorkflowFinalizer(dataSource).reconcile(
        "00000000-0000-4000-8000-000000000000"
      )
    ).resolves.toBeUndefined();
  });

  it("orders the per-task summaries by stepNumber", async () => {
    const wf = await seedWorkflow(dataSource, [
      { stepNumber: 3, taskType: "c", status: TaskStatus.Completed },
      { stepNumber: 1, taskType: "a", status: TaskStatus.Completed },
      { stepNumber: 2, taskType: "b", status: TaskStatus.Completed },
    ]);

    await new WorkflowFinalizer(dataSource).reconcile(wf.workflowId);
    const fresh = await dataSource
      .getRepository(Workflow)
      .findOneByOrFail({ workflowId: wf.workflowId });
    const parsed = JSON.parse(fresh.finalResult!) as WorkflowFinalResult;
    expect(parsed.tasks.map((t) => t.type)).toEqual(["a", "b", "c"]);
  });
});
