import { CallHandler, ExecutionContext, Injectable, NestInterceptor, RequestTimeoutException, SetMetadata } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { Observable, throwError, timeout } from "rxjs";
import { tap } from "rxjs";
import { trace } from "../request-context.js";

const TIMEOUT_KEY = "request-timeout";
const DEFAULT_MS = Number(process.env.REQUEST_TIMEOUT_MS) || 8000;

/** @RequestTimeout(1500) gives one route a different limit (used by the pipeline demo route). */
export const RequestTimeout = (ms: number) => SetMetadata(TIMEOUT_KEY, ms);

/**
 * INTERCEPTOR 3 · global · stops requests that take too long.
 *
 * Uses the RxJS timeout operator on the handler's Observable. If the handler has not answered in
 * time (8 s by default), the request fails with 408 Request Timeout, which then goes through the
 * exception filters like any other error. The client is never left waiting forever.
 */
@Injectable()
export class TimeoutInterceptor implements NestInterceptor {
  constructor(private readonly reflector: Reflector) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const ms = this.reflector.get<number>(TIMEOUT_KEY, context.getHandler()) ?? DEFAULT_MS;
    trace("interceptor", "TimeoutInterceptor", `before: limit ${ms} ms`);
    return next.handle().pipe(
      timeout({
        first: ms,
        with: () => {
          trace("interceptor", "TimeoutInterceptor", `408 after ${ms} ms`);
          return throwError(() => new RequestTimeoutException(`The server took longer than ${ms / 1000} s to answer, so the request was stopped.`));
        }
      }),
      tap(() => trace("interceptor", "TimeoutInterceptor", "after: in time"))
    );
  }
}
