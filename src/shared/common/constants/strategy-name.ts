/**
 * Имена passport-стратегий — контракт между стратегией в modules/auth
 * и guard'ами, которые её используют. Живут в shared, потому что
 * shared не имеет права импортировать из modules.
 */
export const ACCESS_TOKEN_STRATEGY = "access-token";
export const REFRESH_TOKEN_STRATEGY = "refresh-token";
