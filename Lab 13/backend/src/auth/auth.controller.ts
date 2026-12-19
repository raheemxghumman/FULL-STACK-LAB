import { Body, Controller, Get, HttpCode, Post, Query, UseGuards } from "@nestjs/common";
import { ApiConflictResponse, ApiOperation, ApiTags, ApiTooManyRequestsResponse, ApiUnauthorizedResponse } from "@nestjs/swagger";
import { RateLimit, RateLimitGuard } from "../pipeline/guards/rate-limit.guard.js";
import { TraceHandlers } from "../pipeline/trace-handlers.decorator.js";
import { Auth, CurrentToken, CurrentUser } from "./auth.decorators.js";
import { EmailQueryDto, LoginDto, SignupDto } from "./auth.dto.js";
import { AuthService } from "./auth.service.js";
import type { PublicUser } from "../database/types.js";

@ApiTags("Accounts")
@Controller("api/auth")
@TraceHandlers()
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post("signup")
  @UseGuards(RateLimitGuard)
  @RateLimit({ limit: 10, windowSec: 60 })
  @ApiTooManyRequestsResponse({ description: "More than 10 signups a minute from one address" })
  @ApiOperation({ summary: "Create an account; returns a login token" })
  @ApiConflictResponse({ description: "The email already has an account" })
  signup(@Body() dto: SignupDto) {
    return this.auth.signup(dto);
  }

  @Post("login")
  @HttpCode(200)
  @UseGuards(RateLimitGuard)
  @RateLimit({ limit: 10, windowSec: 60, perEmail: true })
  @ApiTooManyRequestsResponse({ description: "More than 10 attempts a minute for one email from one address" })
  @ApiOperation({ summary: "Log in; returns a login token (send it as Authorization: Bearer <token>)" })
  @ApiUnauthorizedResponse({ description: "Wrong email or password" })
  login(@Body() dto: LoginDto) {
    return this.auth.login(dto);
  }

  @Get("me")
  @Auth("user")
  @ApiOperation({ summary: "The logged-in account" })
  me(@CurrentUser() user: PublicUser) {
    return { data: user };
  }

  @Post("logout")
  @HttpCode(200)
  @Auth("user")
  @ApiOperation({ summary: "End this login (the token stops working)" })
  logout(@CurrentToken() token: string) {
    return this.auth.logout(token);
  }

  @Get("email-available")
  @ApiOperation({ summary: "Is this email still free for signup? Used by the signup form while typing" })
  emailAvailable(@Query() query: EmailQueryDto) {
    return this.auth.emailAvailable(query.email);
  }
}
