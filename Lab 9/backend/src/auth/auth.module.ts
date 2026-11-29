import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { AuthController } from "./auth.controller.js";
import { AuthGuard } from "./auth.guard.js";
import { AuthService } from "./auth.service.js";
import { RolesGuard } from "./roles.guard.js";
import { RateLimitGuard } from "../pipeline/guards/rate-limit.guard.js";

@Module({
  controllers: [AuthController],
  providers: [
    AuthService,
    RateLimitGuard,
    // global guards run in this order: first "who are you?" (401), then "are you allowed?" (403)
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard }
  ],
  exports: [AuthService]
})
export class AuthModule {}
