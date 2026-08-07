import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Res,
} from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import type { Response } from "express";
import { AuthService } from "./auth.service";
import { RegisterDto } from "./dto/register.dto";

const AUTH_THROTTLE = {
  default: {
    limit: Number(process.env.AUTH_THROTTLE_LIMIT ?? 5),
    ttl: Number(process.env.AUTH_THROTTLE_TTL ?? 60) * 1000,
  },
};

/**
 * Регистрация админа: POST /auth/register. Открыта — число админов ограничивает
 * только ADMIN_LIMIT (проверяется в AuthService.register).
 */
@Controller("auth")
export class RegisterController {
  constructor(private readonly auth_service: AuthService) {}

  @Post("register")
  @HttpCode(HttpStatus.CREATED)
  @Throttle(AUTH_THROTTLE)
  async register(
    @Body() dto: RegisterDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.auth_service.register(dto);

    response.cookie(
      this.auth_service.get_refresh_cookie_name(),
      result.refresh_token,
      this.auth_service.get_refresh_cookie_options(),
    );

    return { access_token: result.access_token, user: result.user };
  }
}
