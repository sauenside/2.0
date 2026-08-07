export type JwtPayload = {
  sub: string;
  name: string;
};

/**
 * То, что refresh-стратегия кладёт в request.user:
 * помимо пользователя нужен сырой токен — его сверяют с хешем в базе.
 */
export type RefreshTokenPayload = {
  id: string;
  name: string;
  refresh_token: string;
};
