import { ArgumentsHost, Catch, ExceptionFilter, HttpException, Logger } from "@nestjs/common";
import type { Response } from "express";
import { currentContext } from "../request-context.js";
import { httpErrorPayload, sendError } from "./error-response.js";

/**
 * EXCEPTION FILTER 1 · global · @Catch() with no type: the safety net for everything else.
 *
 * A bug (a TypeError, a failed file write ...) is not an HttpException, so no other filter
 * catches it. This one logs the full stack trace on the server, with the request id, and sends
 * the client a plain 500 that does not leak any internal details.
 *
 * It is registered first in main.ts. Nest asks the filters registered later first, so the more
 * specific HttpExceptionFilter gets HttpExceptions and this one only gets what is left.
 * (It still formats an HttpException correctly if one ever reaches it.)
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger("Error");

  catch(exception: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();
    if (exception instanceof HttpException) {
      const { status, payload } = httpErrorPayload(exception);
      return sendError(res, status, payload, "AllExceptionsFilter");
    }
    const id = currentContext()?.id ?? "-";
    this.logger.error(`rid=${id.slice(0, 8)} ${exception instanceof Error ? exception.stack : String(exception)}`);
    sendError(res, 500, { error: "Something went wrong on the server. Please try again." }, "AllExceptionsFilter");
  }
}
