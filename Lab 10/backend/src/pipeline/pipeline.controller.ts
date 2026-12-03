import { Controller, DefaultValuePipe, Get, ParseIntPipe, BadRequestException, Query } from "@nestjs/common";
import { ApiOperation, ApiQuery, ApiTags } from "@nestjs/swagger";
import { Auth } from "../auth/auth.decorators.js";
import { RequestTimeout } from "./interceptors/timeout.interceptor.js";
import { traced } from "./pipes/param.pipes.js";
import { TraceHandlers } from "./trace-handlers.decorator.js";

/** The pipeline of this app, in the order a request meets it. Returned by GET /api/pipeline. */
export const PIPELINE = [
  { order: 1, kind: "middleware", name: "RequestIdMiddleware", scope: "global", file: "pipeline/middleware/request-id.middleware.ts", does: "Gives the request an id (X-Request-Id) and opens the trace." },
  { order: 2, kind: "middleware", name: "LoggerMiddleware", scope: "global", file: "pipeline/middleware/logger.middleware.ts", does: "Logs method, path, status, time and request id when the response is sent." },
  { order: 3, kind: "middleware", name: "JsonBodyMiddleware", scope: "route: POST/PUT/PATCH /api/*", file: "pipeline/middleware/json-body.middleware.ts", does: "Reads JSON bodies (Nest body parser is off); 415 if not JSON, 400 if broken JSON." },
  { order: 4, kind: "guard", name: "AuthGuard", scope: "global (APP_GUARD)", file: "auth/auth.guard.ts", does: "Reads the Bearer token and attaches the user; 401 when a login is needed." },
  { order: 5, kind: "guard", name: "RolesGuard", scope: "global (APP_GUARD)", file: "auth/roles.guard.ts", does: "403 when a route needs the admin and the user is not." },
  { order: 6, kind: "guard", name: "RateLimitGuard", scope: "method: login, signup", file: "pipeline/guards/rate-limit.guard.ts", does: "429 after too many attempts (password guessing)." },
  { order: 7, kind: "interceptor", name: "ResponseMetaInterceptor", scope: "global (APP_INTERCEPTOR)", file: "pipeline/interceptors/response-meta.interceptor.ts", does: "Adds meta { requestId, durationMs } to every answer; writes X-Pipeline-Trace." },
  { order: 8, kind: "interceptor", name: "TimingInterceptor", scope: "global (APP_INTERCEPTOR)", file: "pipeline/interceptors/timing.interceptor.ts", does: "X-Response-Time header; warns about slow requests." },
  { order: 9, kind: "interceptor", name: "TimeoutInterceptor", scope: "global (APP_INTERCEPTOR)", file: "pipeline/interceptors/timeout.interceptor.ts", does: "408 if the handler takes longer than 8 s." },
  { order: 10, kind: "interceptor", name: "ResponseCacheInterceptor", scope: "method: catalogue GET routes", file: "pipeline/interceptors/response-cache.interceptor.ts", does: "Answers repeated GETs from memory (X-Cache: HIT) without running the handler." },
  { order: 11, kind: "pipe", name: "ValidationPipe", scope: "global (useGlobalPipes)", file: "common/validation.ts", does: "Checks bodies and query strings against their DTO classes; 422 with details." },
  { order: 12, kind: "pipe", name: "ParseProductIdPipe / ParseCartIdPipe / ParseIntPipe / DefaultValuePipe", scope: "parameter", file: "pipeline/pipes/param.pipes.ts", does: "Check and convert single route and query parameters; 400 when malformed." },
  { order: 13, kind: "handler", name: "Controller method", scope: "route", file: "catalog/, carts/, orders/, ...", does: "Takes the clean, checked input and calls a service." },
  { order: 14, kind: "service", name: "Services + DatabaseService", scope: "-", file: "catalog/products.service.ts, ...", does: "Business rules (stock, coupons, totals) and saving to data/db.json." },
  { order: 15, kind: "interceptor", name: "Interceptors again, inside out", scope: "-", file: "-", does: "Cache stores the answer, timing stops the clock, meta is added." },
  { order: 16, kind: "filter", name: "OutOfStockFilter", scope: "controller: carts, orders", file: "pipeline/filters/out-of-stock.filter.ts", does: "Only OutOfStockException: adds code OUT_OF_STOCK and a hint." },
  { order: 17, kind: "filter", name: "HttpExceptionFilter", scope: "global (useGlobalFilters)", file: "pipeline/filters/http-exception.filter.ts", does: "Every HttpException becomes { statusCode, error, details?, requestId }." },
  { order: 18, kind: "filter", name: "AllExceptionsFilter", scope: "global (useGlobalFilters)", file: "pipeline/filters/all-exceptions.filter.ts", does: "Anything else (a bug): logged with its stack, client gets a plain 500." }
];

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

@ApiTags("Pipeline (Lab 9)")
@Controller("api/pipeline")
@TraceHandlers()
export class PipelineController {
  @Get()
  @ApiOperation({ summary: "Every piece of the NestJS request pipeline in this app, in order (send X-Debug-Pipeline: 1 to any route to see it live)" })
  describe() {
    return { count: PIPELINE.length, data: PIPELINE };
  }

  @Get("demo/slow")
  @Auth("admin")
  @RequestTimeout(1500)
  @ApiOperation({ summary: "Demo (admin): waits ?ms= milliseconds; over 1500 ms the TimeoutInterceptor answers 408" })
  @ApiQuery({ name: "ms", required: false, example: 3000 })
  async slow(
    @Query("ms", traced(new DefaultValuePipe("3000")), traced(new ParseIntPipe({ exceptionFactory: () => new BadRequestException("ms must be a whole number.") })))
    ms: number
  ) {
    const delay = Math.min(Math.max(ms, 0), 10000);
    await wait(delay);
    return { message: `Answered after ${delay} ms.` };
  }

  @Get("demo/crash")
  @Auth("admin")
  @ApiOperation({ summary: "Demo (admin): a handler with a bug; the AllExceptionsFilter turns it into a plain 500" })
  crash() {
    const order = undefined as unknown as { total: number };
    return { total: order.total };   // TypeError, on purpose
  }
}
