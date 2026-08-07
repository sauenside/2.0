import { PromotionWithTranslations } from "./promotion.repository";
import { is_promotion_active } from "./promotion.pricing";

export function to_promotion_view(promotion: PromotionWithTranslations) {
  return {
    id: promotion.id,
    type: promotion.type,
    value: Number(promotion.value),
    status: promotion.status,
    starts_at: promotion.starts_at,
    ends_at: promotion.ends_at,
    // Вычисляемое: статус подходит И период идёт прямо сейчас.
    is_active: is_promotion_active(promotion),
    translations: promotion.translations.map((translation) => ({
      language: translation.language,
      name: translation.name,
    })),
  };
}
