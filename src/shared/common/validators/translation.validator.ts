import { BadRequestException } from "@nestjs/common";

/**
 * Один язык не должен встречаться в наборе переводов дважды.
 *
 * В базе это же гарантируют уникальные индексы вида @@unique([parent_id, language]),
 * но без этой проверки клиент получил бы сырую ошибку Postgres вместо внятного 400.
 */
export function assert_unique_languages(
  translations: { language: string }[],
): void {
  const languages = translations.map((translation) => translation.language);

  if (new Set(languages).size !== languages.length) {
    throw new BadRequestException("переводы на один язык не должны повторяться");
  }
}
