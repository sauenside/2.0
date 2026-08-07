import { Injectable } from "@nestjs/common";
import { AuthGuard } from "@nestjs/passport";
import { ACCESS_TOKEN_STRATEGY } from "../constants";

/**
 * Защита админских маршрутов. Применяется точечно через @UseGuards():
 * основная часть API публична, поэтому глобальным guard не делаем.
 */
@Injectable()
export class AccessTokenGuard extends AuthGuard(ACCESS_TOKEN_STRATEGY) {}
