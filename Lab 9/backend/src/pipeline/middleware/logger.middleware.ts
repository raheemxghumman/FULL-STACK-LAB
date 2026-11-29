import { Injectable, Logger, NestMiddleware } from "@nestjs/common";
import type { NextFunction, Request, Response } from "express";
import { RequestContext, elapsed, trace } from "../request-context.js";

const COLOURS: Record<string, string> = {
  middleware: "\x1b[36m", guard: "\x1b[33m", interceptor: "\x1b[35m", pipe: "\x1b[34m",
  handler: "\x1b[32m", service: "\x1b[92m", filter: "\x1b[31m"
};

/**
 * MIDDLEWARE 2 · global (every route).
 *
 * Writes one log line per API request when the response has been sent:
 *     GET    /api/products?category=lamps        200   3.1 ms  rid=1f0c9a2e
 * With PIPELINE_TRACE=1 it also prints every stage the request went through, in order.
 * (Lab 8 did this with a plain function in main.ts; Lab 9 makes it a proper Nest middleware class.)
 */
@Injectable()
export class LoggerMiddleware implements NestMiddleware {
  private readonly logger = new Logger("HTTP");
  private readonly quiet = Boolean(process.env.QUIET);
  private readonly showStages = process.env.PIPELINE_TRACE === "1";

  use(req: Request, res: Response, next: NextFunction) {
    trace("middleware", "LoggerMiddleware");
    const ctx = (req as Request & { ctx?: RequestContext }).ctx;

    res.on("finish", () => {
      if (this.quiet || !ctx) return;
      if (!req.originalUrl.startsWith("/api") && req.originalUrl !== "/health") return;
      const ms = elapsed(ctx).toFixed(1).padStart(6);
      this.logger.log(`${req.method.padEnd(6)} ${req.originalUrl.slice(0, 48).padEnd(48)} ${res.statusCode} ${ms} ms  rid=${ctx.id.slice(0, 8)}`);
      if (this.showStages) {
        for (const s of ctx.stages) {
          const colour = COLOURS[s.kind] || "";
          console.log(`        ${String(s.step).padStart(2)}. ${colour}${s.kind.padEnd(11)}\x1b[0m ${s.name}${s.note ? `  \x1b[2m${s.note}\x1b[0m` : ""}  \x1b[2m+${s.at} ms\x1b[0m`);
        }
      }
    });
    next();
  }
}
