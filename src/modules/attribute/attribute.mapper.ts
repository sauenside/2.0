import {
  AttributeWithRelations,
  OptionWithTranslations,
} from "./attribute.repository";

export type AttributeOptionView = {
  id: string;
  sort_number: number;
  translations: { language: string; name: string }[];
};

export type AttributeView = {
  id: string;
  value_type: string;
  status: string;
  translations: { language: string; name: string }[];
  options: AttributeOptionView[];
};

export function to_option_view(
  option: OptionWithTranslations,
): AttributeOptionView {
  return {
    id: option.id,
    sort_number: option.sort_number,
    translations: option.translations.map((translation) => ({
      language: translation.language,
      name: translation.name,
    })),
  };
}

export function to_attribute_view(
  attribute: AttributeWithRelations,
): AttributeView {
  return {
    id: attribute.id,
    value_type: attribute.value_type,
    status: attribute.status,
    translations: attribute.translations.map((translation) => ({
      language: translation.language,
      name: translation.name,
    })),
    options: attribute.options.map(to_option_view),
  };
}
