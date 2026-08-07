import { createParamDecorator, ExecutionContext } from "@nestjs/common";
import { Request } from "express";
import { AuthenticatedUser } from "../types";

/**
 * Достаёт авторизованного пользователя из request.
 * Работает только на маршрутах под guard'ом — иначе request.user пуст.
 */
export const CurrentUser = createParamDecorator(
  (data: keyof AuthenticatedUser | undefined, context: ExecutionContext) => {
    const request = context.switchToHttp().getRequest<Request>();
    const user = request.user as AuthenticatedUser;

    return data ? user?.[data] : user;
  },
);
