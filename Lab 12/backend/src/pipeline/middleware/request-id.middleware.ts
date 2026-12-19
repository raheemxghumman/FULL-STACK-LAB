import { Injectable, NestMiddleware } from "@nestjs/common";
import type { NextFunction, Request, Response } from "express";
import { randomUUID } from "node:crypto";
import { performance } from "node:perf_hooks";
import { RequestContext, requestContext, trace } from "../request-context.js";

/**
 * MIDDLEWARE 1 · global (every route) · runs first.
 *
 * Gives the request an id (or keeps the X-Request-Id the client sent, if it looks safe), sends it
 * back as the X-Request-Id header, and opens the RequestContext that the rest of the pipeline
 * records its stages into. Everything after next() runs inside that context.
 */
@Injectable()
export class RequestIdMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction) {
    const sent = req.header("x-request-id");
    const id = sent && /^[\w.-]{8,64}$/.test(sent) ? sent : randomUUID();
    const ctx: RequestContext = {
      id,
      method: req.method,
      path: req.originalUrl,
      started: performance.now(),
      debug: req.header("x-debug-pipeline") === "1",
      stages: []
    };
    (req as Request & { ctx: RequestContext }).ctx = ctx;
    res.setHeader("X-Request-Id", id);

    requestContext.run(ctx, () => {
      trace("middleware", "RequestIdMiddleware", `id ${id.slice(0, 8)}`);
      next();
    });
  }
}
