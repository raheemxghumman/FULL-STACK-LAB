import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from "@nestjs/common";
import type { Response } from "express";
import { map, Observable } from "rxjs";
import { currentContext, elapsed, trace, writeTraceHeaders } from "../request-context.js";

/**
 * INTERCEPTOR 1 · global (first APP_INTERCEPTOR, so it is the outermost one) · changes the response.
 *
 * Interceptors wrap the handler: the code before next.handle() runs on the way IN, the map() runs
 * on the way OUT with whatever the controller returned. This one adds a "meta" block to every
 * JSON answer, without changing the fields the store's pages already read (data, count, message):
 *
 *   { "data": [...], "count": 12, "meta": { "requestId": "…", "durationMs": 3.2, "cache": "MISS" } }
 *
 * With the request header X-Debug-Pipeline: 1, meta.pipeline lists every stage of the pipeline.
 * Being the outermost interceptor, it is also the last code to run before Nest sends the response,
 * so it writes the X-Pipeline-Trace header here.
 */
@Injectable()
export class ResponseMetaInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    trace("interceptor", "ResponseMetaInterceptor", "before");
    const res = context.switchToHttp().getResponse<Response>();

    return next.handle().pipe(
      map((body) => {
        trace("interceptor", "ResponseMetaInterceptor", "after: meta added");
        const ctx = currentContext();
        writeTraceHeaders(res, ctx);
        if (!ctx || !body || typeof body !== "object" || Array.isArray(body) || Buffer.isBuffer(body)) return body;
        const cache = res.getHeader("X-Cache");
        return {
          ...(body as Record<string, unknown>),   // a copy: a cached object is never changed
          meta: {
            requestId: ctx.id,
            durationMs: elapsed(ctx),
            ...(cache ? { cache } : {}),
            ...(ctx.debug ? { pipeline: ctx.stages } : {})
          }
        };
      })
    );
  }
}
