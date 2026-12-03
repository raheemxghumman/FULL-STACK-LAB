import { ArgumentsHost, Catch, ExceptionFilter, HttpException } from "@nestjs/common";
import type { Response } from "express";
import { httpErrorPayload, sendError } from "./error-response.js";

/**
 * EXCEPTION FILTER 2 · global · @Catch(HttpException): the errors the app throws on purpose.
 *
 * NotFoundException, ConflictException, the ValidationPipe's 422, the guards' 401/403/429, the
 * TimeoutInterceptor's 408, the JsonBodyMiddleware's 415 ... all extend HttpException and end here.
 * The filter turns each one into the API's single error shape (see error-response.ts).
 */
@Catch(HttpException)
export class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: HttpException, host: ArgumentsHost) {
    const { status, payload } = httpErrorPayload(exception);
    sendError(host.switchToHttp().getResponse<Response>(), status, payload, "HttpExceptionFilter");
  }
}
