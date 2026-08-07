import { IsEnum } from "class-validator";
import { Language } from "@/shared/database/prisma";

/**
 * Общая часть всех переводов — только язык.
 *
 * Текстовое поле каждый DTO объявляет сам: у категории и варианта это name(120),
 * у товара name(200) + description, у значения атрибута text(500).
 * Переопределять поле в наследнике нельзя — class-validator НАСЛЕДУЕТ метаданные,
 * и ограничения сложатся вместо замены (MaxLength(120) + MaxLength(200) = 120).
 */
export class TranslationDto {
  @IsEnum(Language, { message: "недопустимый язык" })
  language!: Language;
}
