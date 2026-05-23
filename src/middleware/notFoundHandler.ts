import type { RequestHandler } from "express";
import { NotFoundError } from "../errors/NotFoundError";

/**
 * Fallback handler for unmatched routes. Delegates to the global error
 * middleware via `next()` so the API consistently returns the canonical
 * error envelope.
 */
export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(new NotFoundError(`Route not found: ${req.method} ${req.originalUrl}`));
};
