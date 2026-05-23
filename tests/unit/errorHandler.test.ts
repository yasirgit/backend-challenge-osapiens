import { describe, it, expect, vi } from "vitest";
import type { Request, Response } from "express";
import { errorHandler } from "../../src/middleware/errorHandler";
import { AppError } from "../../src/errors/AppError";
import { NotFoundError } from "../../src/errors/NotFoundError";
import { BadRequestError } from "../../src/errors/BadRequestError";
import { ValidationError } from "../../src/errors/ValidationError";

interface MockResponse {
  status: ReturnType<typeof vi.fn>;
  json: ReturnType<typeof vi.fn>;
}

function makeRes(): MockResponse {
  const res: MockResponse = {
    status: vi.fn(),
    json: vi.fn(),
  };
  res.status.mockReturnValue(res);
  return res;
}

const req = {} as Request;
const next = vi.fn();

describe("errorHandler", () => {
  it("maps NotFoundError to 404 with the NOT_FOUND code", () => {
    const res = makeRes();
    errorHandler(
      new NotFoundError("Workflow X not found"),
      req,
      res as unknown as Response,
      next
    );
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({
      error: { code: "NOT_FOUND", message: "Workflow X not found" },
    });
  });

  it("maps BadRequestError to 400 with the BAD_REQUEST code", () => {
    const res = makeRes();
    errorHandler(
      new BadRequestError("Not yet completed"),
      req,
      res as unknown as Response,
      next
    );
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json.mock.calls[0][0].error.code).toBe("BAD_REQUEST");
  });

  it("maps ValidationError to 400 with the VALIDATION_ERROR code + details", () => {
    const res = makeRes();
    const issues = [{ path: "clientId", message: "required", code: "x" }];
    errorHandler(
      new ValidationError("Invalid request body", issues),
      req,
      res as unknown as Response,
      next
    );
    expect(res.status).toHaveBeenCalledWith(400);
    const body = res.json.mock.calls[0][0];
    expect(body.error.code).toBe("VALIDATION_ERROR");
    expect(body.error.details).toEqual(issues);
  });

  it("propagates the statusCode of a generic AppError", () => {
    const res = makeRes();
    errorHandler(
      new AppError("Teapot", 418, "TEAPOT"),
      req,
      res as unknown as Response,
      next
    );
    expect(res.status).toHaveBeenCalledWith(418);
    expect(res.json.mock.calls[0][0].error.code).toBe("TEAPOT");
  });

  it("falls back to 500 + INTERNAL_SERVER_ERROR for unknown errors", () => {
    const res = makeRes();
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    errorHandler(new Error("boom"), req, res as unknown as Response, next);
    expect(res.status).toHaveBeenCalledWith(500);
    const body = res.json.mock.calls[0][0];
    expect(body.error.code).toBe("INTERNAL_SERVER_ERROR");
    expect(body.error.message).toBe("An unexpected error occurred.");
    expect(body.error.details).toBeUndefined();
    consoleSpy.mockRestore();
  });
});
