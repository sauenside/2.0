import { Injectable, UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PassportStrategy } from "@nestjs/passport";
import { Request } from "express";
import { Strategy } from "passport-jwt";
import { REFRESH_TOKEN_STRATEGY } from "@/shared/common/constants";
import { JwtPayload, RefreshTokenPayload } from "../types/jwt-payload.type";

@Injectable()
export class RefreshTokenStrategy extends PassportStrategy(
  Strategy,
  REFRESH_TOKEN_STRATEGY,
) {
  constructor(config: ConfigService) {
    const cookie_name = config.getOrThrow<string>("REFRESH_COOKIE_NAME");

    super({
      // Refresh живёт только в httpOnly cookie — из заголовков его не принимаем.
      jwtFromRequest: (request: Request): string | null =>
        request?.cookies?.[cookie_name] ?? null,
      ignoreExpiration: false,
      secretOrKey: config.getOrThrow<string>("JWT_REFRESH_SECRET"),
      passReqToCallback: true,
    });

    this.cookie_name = cookie_name;
  }

  private readonly cookie_name: string;

  /**
   * Отдаём сырой токен дальше: сервис сверяет его с хешем в базе,
   * подписи самой по себе недостаточно для «одного сеанса».
   */
  validate(request: Request, payload: JwtPayload): RefreshTokenPayload {
    const refresh_token = request?.cookies?.[this.cookie_name];

    if (!refresh_token) {
      throw new UnauthorizedException("refresh-токен не передан");
    }

    return { id: payload.sub, name: payload.name, refresh_token };
  }
}
