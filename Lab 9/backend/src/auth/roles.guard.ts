import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { AUTH_KEY, AuthLevel } from "./auth.decorators.js";
import { trace } from "../pipeline/request-context.js";
import type { PublicUser } from "../database/types.js";

/**
 * GUARD 2 · global (APP_GUARD, registered after AuthGuard so it runs second) · authorisation:
 * "are you allowed to do this?"
 *
 * AuthGuard has already attached request.user. Routes marked @Auth("admin") need the admin
 * account; a logged-in customer gets 403 Forbidden here. Lab 8 did both checks in one guard;
 * splitting them shows two guards running one after the other.
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const level = this.reflector.getAllAndOverride<AuthLevel | undefined>(AUTH_KEY, [context.getHandler(), context.getClass()]);
    if (level !== "admin") {
      trace("guard", "RolesGuard", "no role needed");
      return true;
    }
    const user: PublicUser | null = context.switchToHttp().getRequest().user;
    if (user?.role !== "admin") {
      trace("guard", "RolesGuard", "403 not admin");
      throw new ForbiddenException("Only the store admin can do this.");
    }
    trace("guard", "RolesGuard", "admin ok");
    return true;
  }
}
