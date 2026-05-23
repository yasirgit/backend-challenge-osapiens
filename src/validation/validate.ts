import type { RequestHandler } from "express";
import type { ZodTypeAny, ZodError, infer as ZodInfer } from "zod";
import { ValidationError } from "../errors/ValidationError";

export type ValidationSource = "body" | "params" | "query";

/**
 * Factory that produces an Express middleware enforcing a Zod schema against
 * the given request source. The parsed (and now strongly-typed) payload
 * replaces the original value on the request, so downstream controllers can
 * trust the data without re-checking.
 */
export function validate<Schema extends ZodTypeAny>(
  schema: Schema,
  source: ValidationSource = "body"
): RequestHandler {
  return (req, _res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      const zodError: ZodError = result.error;
      next(
        new ValidationError(
          `Invalid request ${source}`,
          zodError.issues.map((issue) => ({
            path: issue.path.join("."),
            message: issue.message,
            code: issue.code,
          }))
        )
      );
      return;
    }
    (req as unknown as Record<ValidationSource, ZodInfer<Schema>>)[source] =
      result.data;
    next();
  };
}
