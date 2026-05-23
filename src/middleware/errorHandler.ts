import type { ErrorRequestHandler } from "express";
import { AppError } from "../errors/AppError";
import type { ApiErrorResponse } from "../dtos/error.dto";

/**
 * Global error middleware. Converts any thrown error into the canonical
 * `ApiErrorResponse` shape. Operational errors (`AppError` subclasses)
 * preserve their status code and details; anything else is reported as a
 * generic 500 with the stack logged server-side.
 */
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof AppError) {
    const body: ApiErrorResponse = {
      error: {
        code: err.code,
        message: err.message,
        ...(err.details !== undefined ? { details: err.details } : {}),
      },
    };
    res.status(err.statusCode).json(body);
    return;
  }

  console.error("[errorHandler] Unhandled error:", err);

  const body: ApiErrorResponse = {
    error: {
      code: "INTERNAL_SERVER_ERROR",
      message: "An unexpected error occurred.",
    },
  };
  res.status(500).json(body);
};
