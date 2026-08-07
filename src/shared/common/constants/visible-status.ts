import { Status } from "@/shared/database/prisma";

/**
 * Что видит анонимный клиент: работающие и временно недоступные позиции.
 * INACTIVE скрыт полностью.
 */
export const PUBLIC_STATUSES: Status[] = [Status.ACTIVE, Status.UNAVAILABLE];

/** Админке видно всё, включая скрытое. */
export const ADMIN_STATUSES: Status[] = [
  Status.ACTIVE,
  Status.UNAVAILABLE,
  Status.INACTIVE,
];
