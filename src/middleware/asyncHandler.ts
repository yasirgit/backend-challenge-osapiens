import type { NextFunction, Request, Response } from "express";

/**
 * Express does not natively forward rejected promises from async handlers to
 * the error middleware. This wrapper makes any async controller safe by
 * catching rejections and delegating them to `next()`.
 *
 * The wrapper is generic over the concrete `Request` and `Response` types so
 * controllers can keep their precise body/params typing without having to
 * widen them just to satisfy a middleware signature.
 */
export type AsyncRequestHandler<
  Req extends Request = Request,
  Res extends Response = Response
> = (req: Req, res: Res, next: NextFunction) => Promise<unknown>;

export function asyncHandler<
  Req extends Request = Request,
  Res extends Response = Response
>(
  handler: AsyncRequestHandler<Req, Res>
): (req: Req, res: Res, next: NextFunction) => void {
  return (req, res, next) => {
    handler(req, res, next).catch(next);
  };
}
