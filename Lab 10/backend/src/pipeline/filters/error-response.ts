import { HttpException, HttpStatus } from "@nestjs/common";
import type { Response } from "express";
import { currentContext, trace, writeTraceHeaders } from "../request-context.js";

/**
 * Shared by the exception filters: every error leaves the API in one shape,
 *   { "statusCode": 422, "error": "2 fields are invalid.", "details": [...], "requestId": "…" }
 * the same shape as Lab 8 (the store's pages read "error" and "details"), plus the request id so a
 * user's error can be matched with the server log line. With X-Debug-Pipeline: 1 the body also
 * has "pipeline": every stage the request reached before it failed.
 */
export function httpErrorPayload(exception: HttpException) {
  const status = exception.getStatus();
  const body = exception.getResponse();
  if (typeof body === "string") return { status, payload: { error: body } as Record<string, unknown> };
  const { message, error, statusCode, ...rest } = body as Record<string, unknown>;
  // Nest's own errors use { message, error: "Not Found" }; ours use { error: "...", details }
  const text = typeof error === "string" && !message ? error : Array.isArray(message) ? message.join(" ") : (message as string) ?? error;
  return { status, payload: { error: text, ...rest } as Record<string, unknown> };
}

export function sendError(res: Response, status: number, payload: Record<string, unknown>, filter: string) {
  trace("filter", filter, `${status} ${HttpStatus[status] ?? ""}`.trim());
  const ctx = currentContext();
  if (res.headersSent) return;
  writeTraceHeaders(res, ctx);
  if (status === HttpStatus.UNAUTHORIZED) res.setHeader("WWW-Authenticate", "Bearer");
  res.status(status).json({
    statusCode: status,
    ...payload,
    ...(ctx ? { requestId: ctx.id } : {}),
    ...(ctx?.debug ? { pipeline: ctx.stages } : {})
  });
}
