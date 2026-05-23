/**
 * Base class for all errors that should be treated as "operational" — i.e.
 * known, recoverable errors that map cleanly to HTTP responses.
 *
 * Anything that is NOT an `AppError` bubbling into the global error handler
 * is considered unexpected and gets a 500 with a generic message.
 */
export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(
    message: string,
    statusCode: number,
    code: string,
    details?: unknown
  ) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    Error.captureStackTrace?.(this, this.constructor);
  }
}
