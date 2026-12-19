import { CallHandler, ExecutionContext, Injectable, Logger, NestInterceptor } from "@nestjs/common";
import type { Response } from "express";
import { Observable, tap } from "rxjs";
import { performance } from "node:perf_hooks";
import { trace } from "../request-context.js";

const SLOW_MS = Number(process.env.SLOW_REQUEST_MS) || 500;

/**
 * INTERCEPTOR 2 · global · measures the handler.
 *
 * Starts a timer on the way in and, on the way out, sends X-Response-Time with how long the
 * guards-to-handler part took. Requests slower than SLOW_REQUEST_MS (500 ms) are logged as a warning.
 * It also tells you which controller method handled the request (context.getClass/getHandler).
 */
@Injectable()
export class TimingInterceptor implements NestInterceptor {
  private readonly logger = new Logger("Timing");

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const route = `${context.getClass().name}.${context.getHandler().name}`;
    trace("interceptor", "TimingInterceptor", "before: timer started");
    const start = performance.now();
    const res = context.switchToHttp().getResponse<Response>();

    return next.handle().pipe(
      tap(() => {
        const ms = Math.round((performance.now() - start) * 100) / 100;
        if (!res.headersSent) res.setHeader("X-Response-Time", `${ms}ms`);
        trace("interceptor", "TimingInterceptor", `after: ${ms} ms`);
        if (ms > SLOW_MS) this.logger.warn(`${route} took ${ms} ms`);
      })
    );
  }
}
