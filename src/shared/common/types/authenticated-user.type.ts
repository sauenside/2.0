/**
 * Форма, которую стратегия кладёт в request.user.
 * Её читает декоратор @CurrentUser() в любом модуле.
 */
export type AuthenticatedUser = {
  id: string;
  name: string;
};
