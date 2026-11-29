import { AsyncLocalStorage } from "node:async_hooks";
import { performance } from "node:perf_hooks";
import type { Response } from "express";

/*
 * Lab 9: one RequestContext per HTTP request.
 *
 * RequestIdMiddleware (the first piece of the pipeline) creates it and runs the rest of the request
 * inside AsyncLocalStorage, so every later piece (guards, interceptors, pipes, the controller, the
 * services, the exception filters) can call trace() without being passed the request object.
 * Pipes, for example, never receive the request, but they can still record that they ran.
 *
 * The recorded stages are how the pipeline can be seen from outside:
 *   - every response has an  X-Pipeline-Trace  header, e.g.  mw:RequestId > mw:Logger > guard:Auth > ...
 *   - send  X-Debug-Pipeline: 1  and the JSON body also gets  meta.pipeline  with every stage and its time
 *   - start the server with  PIPELINE_TRACE=1  and the console prints each request's stages
 */

export type StageKind = "middleware" | "guard" | "interceptor" | "pipe" | "handler" | "service" | "filter";

export interface Stage {
  step: number;
  kind: StageKind;
  name: string;
  note?: string;
  /** milliseconds since the request entered the pipeline */
  at: number;
}

export interface RequestContext {
  id: string;
  method: string;
  path: string;
  started: number;
  /** the client sent X-Debug-Pipeline: 1, so the stages are also put in the response body */
  debug: boolean;
  stages: Stage[];
}

export const requestContext = new AsyncLocalStorage<RequestContext>();

export const currentContext = (): RequestContext | undefined => requestContext.getStore();

export const elapsed = (ctx: RequestContext) => Math.round((performance.now() - ctx.started) * 100) / 100;

/** Records that a piece of the pipeline ran. Does nothing outside a request (e.g. while seeding). */
export function trace(kind: StageKind, name: string, note?: string) {
  const ctx = requestContext.getStore();
  if (!ctx) return;
  ctx.stages.push({ step: ctx.stages.length + 1, kind, name, ...(note ? { note } : {}), at: elapsed(ctx) });
}

const SHORT: Record<StageKind, string> = {
  middleware: "mw", guard: "guard", interceptor: "int", pipe: "pipe", handler: "handler", service: "svc", filter: "filter"
};

/** The compact one-line form used for the X-Pipeline-Trace header. */
export function traceLine(ctx: RequestContext) {
  return ctx.stages
    .map((s) => `${SHORT[s.kind]}:${s.name.replace(/(Middleware|Guard|Interceptor|Pipe|Filter)$/, "")}${s.note && s.kind !== "handler" && s.kind !== "service" ? `(${s.note})` : ""}`)
    .join(" > ")
    .replace(/[^\x20-\x7e]/g, "");   // headers must be plain ASCII
}

/** Puts the request id and the trace on the response, if the headers have not been sent yet. */
export function writeTraceHeaders(res: Response, ctx = currentContext()) {
  if (!ctx || res.headersSent) return;
  res.setHeader("X-Request-Id", ctx.id);
  res.setHeader("X-Pipeline-Trace", traceLine(ctx).slice(0, 4000));
}
