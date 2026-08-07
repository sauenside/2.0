import { AuthenticatedUser } from "@/shared/common/types";

export type AuthTokens = {
  access_token: string;
  refresh_token: string;
};

/**
 * Результат login/register/refresh для контроллера:
 * refresh уезжает в cookie, остальное — в тело ответа.
 */
export type AuthResult = AuthTokens & {
  user: AuthenticatedUser;
};
