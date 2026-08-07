import { Settings } from "@/shared/database/prisma";

/**
 * Публично отдаём только то, что нужно витрине: язык по умолчанию,
 * выбранный филиал и включён ли блок отзывов. Лимит отзывов на номер —
 * внутренняя механика модерации, наружу не уходит.
 */
export function to_settings_public_view(settings: Settings) {
  return {
    default_language: settings.default_language,
    default_branch_id: settings.default_branch_id,
    reviews_enabled: settings.reviews_enabled,
  };
}

export function to_settings_admin_view(settings: Settings) {
  return {
    default_language: settings.default_language,
    default_branch_id: settings.default_branch_id,
    reviews_enabled: settings.reviews_enabled,
    review_limit_per_phone: settings.review_limit_per_phone,
    created_at: settings.created_at,
    updated_at: settings.updated_at,
  };
}
