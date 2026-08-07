import { Transform } from "class-transformer";
import { IsNotEmpty, IsString, MaxLength } from "class-validator";
import { TranslationDto } from "./translation.dto";

/**
 * Перевод, состоящий из одного названия. Подходит категориям, атрибутам,
 * их опциям и вариантам товара — у всех форма совпадает буквально.
 *
 * Сущностям с другими лимитами или полями (товар — name 200 + description,
 * значение атрибута — text 500) нужен свой DTO: переопределить MaxLength
 * в наследнике нельзя, class-validator наследует метаданные и ограничения
 * складываются вместо замены.
 */
export class NameTranslationDto extends TranslationDto {
  @IsString({ message: "название должно быть строкой" })
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsNotEmpty({ message: "название не должно быть пустым" })
  @MaxLength(120, { message: "название должно быть не длиннее 120 символов" })
  name!: string;
}
