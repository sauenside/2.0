import { IsOptional, IsString, MaxLength } from "class-validator";
import { NameTranslationDto } from "./name-translation.dto";

/**
 * Перевод с названием и необязательным описанием.
 *
 * Наследование безопасно: description — новое поле, а не переопределение.
 * Ловушка class-validator (сложение ограничений вместо замены) срабатывает
 * только когда наследник объявляет то же свойство заново.
 */
export class DescriptionTranslationDto extends NameTranslationDto {
  @IsOptional()
  @IsString({ message: "описание должно быть строкой" })
  @MaxLength(4000, { message: "описание должно быть не длиннее 4000 символов" })
  description?: string;
}
