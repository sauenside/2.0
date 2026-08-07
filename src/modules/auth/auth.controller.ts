import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Res,
  UseGuards,
} from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import type { Response } from "express";
import { CurrentUser } from "@/shared/common/decorators";
import { AccessTokenGuard } from "@/shared/common/guards";
import type { AuthenticatedUser } from "@/shared/common/types";
import { AuthService } from "./auth.service";
import { LoginDto } from "./dto/login.dto";
import { RefreshTokenGuard } from "./guards/refresh-token.guard";
import type { AuthResult } from "./types/auth-result.type";
import type { RefreshTokenPayload } from "./types/jwt-payload.type";

/**
 * Значения читаются при загрузке модуля, до инициализации ConfigService:
 * декораторы вычисляются раньше. dotenv подключён первой строкой main.ts.
 */
const AUTH_THROTTLE = {
  default: {
    limit: Number(process.env.AUTH_THROTTLE_LIMIT ?? 5),
    ttl: Number(process.env.AUTH_THROTTLE_TTL ?? 60) * 1000,
  },
};

@Controller("auth")
export class AuthController {
  constructor(private readonly auth_service: AuthService) {}

  @Post("login")
  @HttpCode(HttpStatus.OK)
  @Throttle(AUTH_THROTTLE)
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.auth_service.login(dto);

    return this.send_tokens(result, response);
  }

  @Post("refresh")
  @HttpCode(HttpStatus.OK)
  @Throttle(AUTH_THROTTLE)
  @UseGuards(RefreshTokenGuard)
  async refresh(
    @CurrentUser() user: RefreshTokenPayload,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.auth_service.refresh(user.id, user.refresh_token);

    return this.send_tokens(result, response);
  }

  @Post("logout")
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(AccessTokenGuard)
  async logout(
    @CurrentUser() user: AuthenticatedUser,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    await this.auth_service.logout(user.id);

    response.clearCookie(
      this.auth_service.get_refresh_cookie_name(),
      this.auth_service.get_refresh_cookie_options(),
    );
  }

  /**
   * Refresh уходит в httpOnly cookie, access — в тело ответа.
   */
  private send_tokens(result: AuthResult, response: Response) {
    response.cookie(
      this.auth_service.get_refresh_cookie_name(),
      result.refresh_token,
      this.auth_service.get_refresh_cookie_options(),
    );

    return { access_token: result.access_token, user: result.user };
  }
}
