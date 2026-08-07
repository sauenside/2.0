import { Injectable } from "@nestjs/common";
import { AuthGuard } from "@nestjs/passport";
import { REFRESH_TOKEN_STRATEGY } from "@/shared/common/constants";

/**
 * Используется только на /auth/refresh, поэтому остаётся внутри модуля
 * (в отличие от AccessTokenGuard, который нужен всем админским маршрутам).
 */
@Injectable()
export class RefreshTokenGuard extends AuthGuard(REFRESH_TOKEN_STRATEGY) {}
