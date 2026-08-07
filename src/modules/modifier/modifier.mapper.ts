import { ModifierWithRelations } from "./modifier.repository";

type TargetWithTranslations = {
  id: string;
  translations: { language: string; name: string }[];
} | null;

function to_target_view(target: TargetWithTranslations) {
  if (!target) {
    return null;
  }
  return {
    id: target.id,
    translations: target.translations.map((translation) => ({
      language: translation.language,
      name: translation.name,
    })),
  };
}

export function to_modifier_view(modifier: ModifierWithRelations) {
  return {
    id: modifier.id,
    minimum: modifier.minimum,
    maximum: modifier.maximum,
    // Отдельного флага в базе нет: обязательность — это minimum > 0.
    is_required: modifier.minimum > 0,
    status: modifier.status,
    sort_number: modifier.sort_number,
    translations: modifier.translations.map((translation) => ({
      language: translation.language,
      name: translation.name,
    })),
    options: modifier.options.map((option) => ({
      id: option.id,
      quantity: option.quantity,
      price: Number(option.price),
      is_default_chosen: option.is_default_chosen,
      sort_number: option.sort_number,
      product: to_target_view(option.product),
      variant: to_target_view(option.variant),
      composite: to_target_view(option.composite),
    })),
  };
}
