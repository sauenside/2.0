import { CompositeWithTranslations } from "./composite.repository";

export function to_composite_view(composite: CompositeWithTranslations) {
  return {
    id: composite.id,
    emoji: composite.emoji,
    status: composite.status,
    sort_number: composite.sort_number,
    translations: composite.translations.map((translation) => ({
      language: translation.language,
      name: translation.name,
      description: translation.description,
    })),
  };
}
