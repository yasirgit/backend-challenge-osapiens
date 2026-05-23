/**
 * Standardised error envelope returned by every endpoint when something
 * goes wrong. Designed to be consumed verbatim by a frontend (no
 * server-side stack traces leaked).
 */
export interface ApiErrorResponse {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}
