import { CanActivate, ExecutionContext, HttpException, HttpStatus, Injectable, SetMetadata } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { Request, Response } from "express";
import { trace } from "../request-context.js";

export interface RateLimitOptions {
  /** how many requests are allowed in one window */
  limit: number;
  /** length of the window in seconds */
  windowSec: number;
  /** also count per email address in the body (so one IP can still log in to different accounts) */
  perEmail?: boolean;
}

const RATE_LIMIT_KEY = "rate-limit";

/** @RateLimit({ limit: 10, windowSec: 60 }) on a route, together with @UseGuards(RateLimitGuard). */
export const RateLimit = (options: RateLimitOptions) => SetMetadata(RATE_LIMIT_KEY, options);

/**
 * GUARD 3 · method-scoped (@UseGuards on login and signup in AuthController).
 *
 * Stops password guessing: each IP address (and email, for login) gets a fixed number of attempts
 * per time window. The next attempt gets 429 Too Many Requests and a Retry-After header.
 * Method-scoped guards run after the global ones, so by now AuthGuard and RolesGuard have run.
 */
@Injectable()
export class RateLimitGuard implements CanActivate {
  private readonly hits = new Map<string, { count: number; resetAt: number }>();

  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const options = this.reflector.get<RateLimitOptions>(RATE_LIMIT_KEY, context.getHandler());
    if (!options) return true;
    const req = context.switchToHttp().getRequest<Request>();
    const res = context.switchToHttp().getResponse<Response>();

    const email = options.perEmail && typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const key = `${context.getClass().name}.${context.getHandler().name}|${req.ip}|${email}`;
    const now = Date.now();
    let entry = this.hits.get(key);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + options.windowSec * 1000 };
      this.hits.set(key, entry);
    }
    entry.count++;

    const left = Math.max(0, options.limit - entry.count);
    res.setHeader("X-RateLimit-Limit", String(options.limit));
    res.setHeader("X-RateLimit-Remaining", String(left));

    if (entry.count > options.limit) {
      const wait = Math.ceil((entry.resetAt - now) / 1000);
      res.setHeader("Retry-After", String(wait));
      trace("guard", "RateLimitGuard", `429 attempt ${entry.count}/${options.limit}`);
      throw new HttpException({ error: `Too many attempts. Please wait ${wait} seconds and try again.`, retryAfter: wait }, HttpStatus.TOO_MANY_REQUESTS);
    }
    trace("guard", "RateLimitGuard", `attempt ${entry.count}/${options.limit}`);
    if (this.hits.size > 5000) this.sweep(now);
    return true;
  }

  private sweep(now: number) {
    for (const [key, entry] of this.hits) if (entry.resetAt <= now) this.hits.delete(key);
  }
}
