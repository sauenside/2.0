import { VacancyWithTranslations } from "./vacancy.repository";

/**
 * Отдельной карточки у вакансии нет — список сразу несёт описание,
 * фронт раскрывает аккордеоном.
 */
export function to_vacancy_view(vacancy: VacancyWithTranslations) {
  return {
    id: vacancy.id,
    phone_number: vacancy.phone_number,
    status: vacancy.status,
    sort_number: vacancy.sort_number,
    // Decimal из Prisma не сериализуется в число сам по себе.
    salary_from:
      vacancy.salary_from === null ? null : Number(vacancy.salary_from),
    salary_to: vacancy.salary_to === null ? null : Number(vacancy.salary_to),
    translations: vacancy.translations.map((translation) => ({
      language: translation.language,
      title: translation.title,
      description: translation.description,
    })),
  };
}
