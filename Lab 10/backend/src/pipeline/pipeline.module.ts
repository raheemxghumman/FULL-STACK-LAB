import { MiddlewareConsumer, Module, NestModule, RequestMethod } from "@nestjs/common";
import { APP_INTERCEPTOR } from "@nestjs/core";
import { JsonBodyMiddleware } from "./middleware/json-body.middleware.js";
import { LoggerMiddleware } from "./middleware/logger.middleware.js";
import { RequestIdMiddleware } from "./middleware/request-id.middleware.js";
import { ResponseMetaInterceptor } from "./interceptors/response-meta.interceptor.js";
import { TimeoutInterceptor } from "./interceptors/timeout.interceptor.js";
import { TimingInterceptor } from "./interceptors/timing.interceptor.js";
import { PipelineController } from "./pipeline.controller.js";

/**
 * Lab 9: the request pipeline, in one module.
 *
 *   request ─► middleware ─► guards ─► interceptors (in) ─► pipes ─► controller ─► service
 *                                                                                       │
 *   response ◄──────────────── exception filters (only on error) ◄─ interceptors (out) ◄┘
 *
 * This module binds the middleware (configure) and the global interceptors (APP_INTERCEPTOR).
 * Global interceptors wrap each other in the order they are listed here: ResponseMeta is the
 * outermost, so it runs first on the way in and last on the way out.
 * The guards are bound in AuthModule (APP_GUARD), the global pipe and filters in main.ts, and the
 * route-specific pieces with @UseGuards / @UseInterceptors / @UseFilters / @Param(..., Pipe).
 */
@Module({
  controllers: [PipelineController],
  providers: [
    { provide: APP_INTERCEPTOR, useClass: ResponseMetaInterceptor },
    { provide: APP_INTERCEPTOR, useClass: TimingInterceptor },
    { provide: APP_INTERCEPTOR, useClass: TimeoutInterceptor }
  ]
})
export class PipelineModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    // global: every route, in this order
    consumer.apply(RequestIdMiddleware, LoggerMiddleware).forRoutes({ path: "{*path}", method: RequestMethod.ALL });
    // route-scoped: only requests that can carry a body, only under /api
    consumer.apply(JsonBodyMiddleware).forRoutes(
      { path: "api/{*path}", method: RequestMethod.POST },
      { path: "api/{*path}", method: RequestMethod.PUT },
      { path: "api/{*path}", method: RequestMethod.PATCH }
    );
  }
}
