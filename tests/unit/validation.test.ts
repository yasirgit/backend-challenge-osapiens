import { describe, it, expect } from "vitest";
import {
  CreateAnalysisSchema,
  WorkflowIdParamSchema,
} from "../../src/validation/schemas";

describe("CreateAnalysisSchema", () => {
  it("accepts a well-formed polygon payload", () => {
    const result = CreateAnalysisSchema.safeParse({
      clientId: "client-1",
      geoJson: {
        type: "Polygon",
        coordinates: [
          [
            [0, 0],
            [0, 1],
            [1, 1],
            [1, 0],
            [0, 0],
          ],
        ],
      },
    });
    expect(result.success).toBe(true);
  });

  it("rejects an empty clientId", () => {
    const result = CreateAnalysisSchema.safeParse({
      clientId: "",
      geoJson: {
        type: "Polygon",
        coordinates: [[[0, 0], [0, 1], [1, 1], [1, 0], [0, 0]]],
      },
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].path).toContain("clientId");
    }
  });

  it("rejects a non-Polygon geometry type", () => {
    const result = CreateAnalysisSchema.safeParse({
      clientId: "c",
      geoJson: { type: "Point", coordinates: [0, 0] },
    });
    expect(result.success).toBe(false);
  });

  it("rejects a ring with fewer than 4 positions", () => {
    const result = CreateAnalysisSchema.safeParse({
      clientId: "c",
      geoJson: {
        type: "Polygon",
        coordinates: [[[0, 0], [1, 0], [0, 0]]],
      },
    });
    expect(result.success).toBe(false);
  });

  it("rejects coordinates with non-numeric values", () => {
    const result = CreateAnalysisSchema.safeParse({
      clientId: "c",
      geoJson: {
        type: "Polygon",
        coordinates: [[["a", "b"], [0, 1], [1, 1], [1, 0], ["a", "b"]]],
      },
    });
    expect(result.success).toBe(false);
  });

  it("rejects a missing clientId outright", () => {
    const result = CreateAnalysisSchema.safeParse({
      geoJson: {
        type: "Polygon",
        coordinates: [[[0, 0], [0, 1], [1, 1], [1, 0], [0, 0]]],
      },
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      const paths = result.error.issues.map((i) => i.path.join("."));
      expect(paths).toContain("clientId");
    }
  });
});

describe("WorkflowIdParamSchema", () => {
  it("accepts a valid v4 UUID", () => {
    const result = WorkflowIdParamSchema.safeParse({
      id: "3433c76d-f226-4c91-afb5-7dfc7accab24",
    });
    expect(result.success).toBe(true);
  });

  it("rejects a non-UUID string", () => {
    const result = WorkflowIdParamSchema.safeParse({ id: "not-a-uuid" });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].path).toEqual(["id"]);
    }
  });
});
