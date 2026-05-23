import { describe, it, expect } from "vitest";
import { PolygonAreaJob } from "../../src/jobs/PolygonAreaJob";
import { Task } from "../../src/models/Task";
import { BadRequestError } from "../../src/errors/BadRequestError";
import type { DataSource } from "typeorm";

// PolygonAreaJob doesn't touch the DataSource, so we can hand in a stub.
const noopContext = {
  dataSource: {} as DataSource,
  dependencyOutput: null,
};

function makeTask(geoJson: unknown): Task {
  const task = new Task();
  task.geoJson = typeof geoJson === "string" ? geoJson : JSON.stringify(geoJson);
  return task;
}

describe("PolygonAreaJob", () => {
  const job = new PolygonAreaJob();

  it("declares its taskType as 'polygonArea'", () => {
    expect(job.type).toBe("polygonArea");
  });

  it("returns a positive area for a square polygon", async () => {
    const task = makeTask({
      type: "Polygon",
      coordinates: [[
        [0, 0],
        [0, 0.001],
        [0.001, 0.001],
        [0.001, 0],
        [0, 0],
      ]],
    });
    const out = await job.run(task, noopContext);
    expect(out.areaSqMeters).toBeGreaterThan(0);
    expect(Number.isFinite(out.areaSqMeters)).toBe(true);
  });

  it("accepts a Feature wrapping a Polygon", async () => {
    const task = makeTask({
      type: "Feature",
      properties: {},
      geometry: {
        type: "Polygon",
        coordinates: [[
          [0, 0],
          [0, 0.001],
          [0.001, 0.001],
          [0.001, 0],
          [0, 0],
        ]],
      },
    });
    const out = await job.run(task, noopContext);
    expect(out.areaSqMeters).toBeGreaterThan(0);
  });

  it("throws BadRequestError when geoJson is not valid JSON", async () => {
    const task = makeTask("not-json");
    await expect(job.run(task, noopContext)).rejects.toThrow(BadRequestError);
  });

  it("throws BadRequestError when geometry is a Point", async () => {
    const task = makeTask({ type: "Point", coordinates: [0, 0] });
    await expect(job.run(task, noopContext)).rejects.toThrow(BadRequestError);
  });

  it("throws BadRequestError when a Feature wraps a non-Polygon", async () => {
    const task = makeTask({
      type: "Feature",
      properties: {},
      geometry: { type: "Point", coordinates: [0, 0] },
    });
    await expect(job.run(task, noopContext)).rejects.toThrow(BadRequestError);
  });

  it("throws BadRequestError when the input is null", async () => {
    const task = makeTask("null");
    await expect(job.run(task, noopContext)).rejects.toThrow(BadRequestError);
  });
});
