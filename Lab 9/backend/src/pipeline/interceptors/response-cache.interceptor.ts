import { CallHandler, ExecutionContext, Injectable, NestInterceptor, SetMetadata } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { Request, Response } from "express";
import { Observable, of, tap } from "rxjs";
import { DatabaseService } from "../../database/database.service.js";
import { trace } from "../request-context.js";

const TTL_KEY = "cache-ttl";
const MAX_ENTRIES = 200;

/** @CacheTtl(30) sets how many seconds a cached answer may be reused (default 30). */
export const CacheTtl = (seconds: number) => SetMetadata(TTL_KEY, seconds);

/**
 * INTERCEPTOR 4 · method-scoped (@UseInterceptors on the catalogue GET routes) · a response cache.
 *
 * The first request for a URL runs normally and its answer is kept (X-Cache: MISS). A repeat of the
 * same URL is answered straight from memory (X-Cache: HIT): the pipes, the controller and the
 * service do not run at all, which the pipeline trace shows. This is why an interceptor, and not
 * a guard or a pipe, is the right place for caching: it can skip the handler and still return a value.
 *
 * The key includes DatabaseService.version, which goes up on every save. So any change (an order
 * that lowers the stock, a new review, an admin edit) makes every old entry unusable at once.
 */
@Injectable()
export class ResponseCacheInterceptor implements NestInterceptor {
  private readonly store = new Map<string, { body: unknown; expires: number }>();

  constructor(private readonly reflector: Reflector, private readonly db: DatabaseService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = context.switchToHttp().getRequest<Request>();
    const res = context.switchToHttp().getResponse<Response>();
    if (req.method !== "GET") return next.handle();

    const ttl = this.reflector.get<number>(TTL_KEY, context.getHandler()) ?? 30;
    const key = `${req.originalUrl}|v${this.db.version}`;
    const hit = this.store.get(key);
    if (hit && hit.expires > Date.now()) {
      res.setHeader("X-Cache", "HIT");
      trace("interceptor", "ResponseCacheInterceptor", "HIT: handler skipped");
      return of(hit.body);
    }

    res.setHeader("X-Cache", "MISS");
    trace("interceptor", "ResponseCacheInterceptor", "MISS: calling handler");
    return next.handle().pipe(
      tap((body) => {
        if (this.store.size >= MAX_ENTRIES) this.store.delete(this.store.keys().next().value as string);
        this.store.set(key, { body, expires: Date.now() + ttl * 1000 });
        trace("interceptor", "ResponseCacheInterceptor", `after: stored for ${ttl} s`);
      })
    );
  }
}
