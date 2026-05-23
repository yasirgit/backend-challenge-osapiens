import { describe, it, expect, beforeEach, afterEach } from "vitest";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import type { DataSource } from "typeorm";
import { WorkflowFactory } from "../../src/workflows/WorkflowFactory";
import { Task } from "../../src/models/Task";
import { Workflow } from "../../src/models/Workflow";
import { TaskStatus } from "../../src/types/TaskStatus";
import { WorkflowStatus } from "../../src/types/WorkflowStatus";
import { BadRequestError } from "../../src/errors/BadRequestError";
import { createTestDataSource } from "./testHelpers";

const SAMPLE_GEOJSON = JSON.stringify({
  type: "Polygon",
  coordinates: [[
    [0, 0],
    [0, 1],
    [1, 1],
    [1, 0],
    [0, 0],
  ]],
});

function writeYaml(content: string): string {
  const file = path.join(os.tmpdir(), `wf-${Date.now()}-${Math.random()}.yml`);
  fs.writeFileSync(file, content);
  return file;
}

describe("WorkflowFactory", () => {
  let dataSource: DataSource;
  const cleanup: string[] = [];

  beforeEach(async () => {
    dataSource = await createTestDataSource();
  });

  afterEach(async () => {
    await dataSource.destroy();
    while (cleanup.length > 0) {
      const f = cleanup.pop()!;
      try {
        fs.unlinkSync(f);
      } catch {
        // ignored
      }
    }
  });

  function yamlFile(content: string): string {
    const f = writeYaml(content);
    cleanup.push(f);
    return f;
  }

  it("creates a workflow and tasks from a valid YAML definition", async () => {
    const file = yamlFile(
      `name: "wf"\nsteps:\n  - taskType: "polygonArea"\n    stepNumber: 1\n  - taskType: "analysis"\n    stepNumber: 2\n`
    );

    const factory = new WorkflowFactory(dataSource);
    const workflow = await factory.createWorkflowFromYAML(
      file,
      "client-1",
      SAMPLE_GEOJSON
    );

    expect(workflow.workflowId).toBeTruthy();
    expect(workflow.name).toBe("wf");
    expect(workflow.status).toBe(WorkflowStatus.Initial);

    const tasks = await dataSource.getRepository(Task).find({
      relations: ["workflow"],
    });
    expect(tasks).toHaveLength(2);
    expect(tasks.map((t) => t.taskType).sort()).toEqual([
      "analysis",
      "polygonArea",
    ]);
    expect(tasks.every((t) => t.status === TaskStatus.Queued)).toBe(true);
    expect(tasks.every((t) => t.dependencyId === null || t.dependencyId === undefined)).toBe(true);
  });

  it("resolves dependsOn into a self-referencing dependencyId", async () => {
    const file = yamlFile(
      `name: "wf"\nsteps:\n  - taskType: "polygonArea"\n    stepNumber: 1\n  - taskType: "reportGeneration"\n    stepNumber: 2\n    dependsOn: 1\n`
    );

    const factory = new WorkflowFactory(dataSource);
    await factory.createWorkflowFromYAML(file, "c", SAMPLE_GEOJSON);

    const taskRepo = dataSource.getRepository(Task);
    const polygonTask = await taskRepo.findOneByOrFail({ taskType: "polygonArea" });
    const reportTask = await taskRepo.findOneByOrFail({
      taskType: "reportGeneration",
    });

    expect(reportTask.dependencyId).toBe(polygonTask.taskId);
    expect(polygonTask.dependencyId).toBeNull();
  });

  it("rejects an unknown taskType", async () => {
    const file = yamlFile(
      `name: "wf"\nsteps:\n  - taskType: "nope"\n    stepNumber: 1\n`
    );
    const factory = new WorkflowFactory(dataSource);
    await expect(
      factory.createWorkflowFromYAML(file, "c", SAMPLE_GEOJSON)
    ).rejects.toThrow(BadRequestError);
  });

  it("rejects duplicate stepNumbers", async () => {
    const file = yamlFile(
      `name: "wf"\nsteps:\n  - taskType: "polygonArea"\n    stepNumber: 1\n  - taskType: "analysis"\n    stepNumber: 1\n`
    );
    const factory = new WorkflowFactory(dataSource);
    await expect(
      factory.createWorkflowFromYAML(file, "c", SAMPLE_GEOJSON)
    ).rejects.toThrow(/Duplicate stepNumber/);
  });

  it("rejects a self-referencing dependsOn", async () => {
    const file = yamlFile(
      `name: "wf"\nsteps:\n  - taskType: "polygonArea"\n    stepNumber: 1\n    dependsOn: 1\n`
    );
    const factory = new WorkflowFactory(dataSource);
    await expect(
      factory.createWorkflowFromYAML(file, "c", SAMPLE_GEOJSON)
    ).rejects.toThrow(/cannot depend on itself/);
  });

  it("rejects dependsOn pointing at a missing step", async () => {
    const file = yamlFile(
      `name: "wf"\nsteps:\n  - taskType: "polygonArea"\n    stepNumber: 1\n  - taskType: "analysis"\n    stepNumber: 2\n    dependsOn: 99\n`
    );
    const factory = new WorkflowFactory(dataSource);
    await expect(
      factory.createWorkflowFromYAML(file, "c", SAMPLE_GEOJSON)
    ).rejects.toThrow(/missing step/);
  });

  it("rejects an empty steps array", async () => {
    const file = yamlFile(`name: "wf"\nsteps: []\n`);
    const factory = new WorkflowFactory(dataSource);
    await expect(
      factory.createWorkflowFromYAML(file, "c", SAMPLE_GEOJSON)
    ).rejects.toThrow(BadRequestError);
  });

  it("rejects a definition without a name", async () => {
    const file = yamlFile(
      `steps:\n  - taskType: "polygonArea"\n    stepNumber: 1\n`
    );
    const factory = new WorkflowFactory(dataSource);
    await expect(
      factory.createWorkflowFromYAML(file, "c", SAMPLE_GEOJSON)
    ).rejects.toThrow(/name/);
  });
});
