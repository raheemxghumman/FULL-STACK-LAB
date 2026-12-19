import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { AUTH_KEY, AuthLevel } from "./auth.decorators.js";
import { AuthService } from "./auth.service.js";
import { trace } from "../pipeline/request-context.js";

/**
 * GUARD 1 · global (APP_GUARD in auth.module.ts) · authentication: "who are you?"
 *
 * Reads "Authorization: Bearer <token>", finds the session, and attaches request.user.
 * If the route needs a login (@Auth("user") or @Auth("admin")) and there is no valid token,
 * it stops the request with 401. Whether the user is ALLOWED (admin or not) is RolesGuard's job.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly reflector: Reflector, private readonly auth: AuthService) {}

  canActivate(context: ExecutionContext): boolean {
    const level = this.reflector.getAllAndOverride<AuthLevel | undefined>(AUTH_KEY, [context.getHandler(), context.getClass()]);
    const request = context.switchToHttp().getRequest();
    if (!level) {
      trace("guard", "AuthGuard", "public route");
      return true;
    }

    const match = /^Bearer\s+(\S+)$/i.exec(String(request.headers.authorization || ""));
    const user = match ? this.auth.userForToken(match[1]) : null;
    request.user = user;
    request.token = match ? match[1] : null;

    if (!user && level !== "optional") {
      trace("guard", "AuthGuard", match ? "401 token expired" : "401 no token");
      throw new UnauthorizedException(match ? "Your login has expired. Please log in again." : "Please log in first.");
    }
    trace("guard", "AuthGuard", user ? `${user.role} ${user.id}` : "guest (optional login)");
    return true;
  }
}
