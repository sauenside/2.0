import { Transform } from "class-transformer";
import { IsNotEmpty, IsString, MaxLength } from "class-validator";
import { TranslationDto } from "./translation.dto";

/**
 * Перевод с заголовком. Подходит контенту: у поста к нему добавляется
 * content, у вакансии — description.
 *
 * Переопределять title в наследнике нельзя: class-validator наследует
 * метаданные, и ограничения сложатся вместо замены.
 */
export class TitleTranslationDto extends TranslationDto {
  @IsString({ message: "заголовок должен быть строкой" })
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsNotEmpty({ message: "заголовок не должен быть пустым" })
  @MaxLength(200, { message: "заголовок должен быть не длиннее 200 символов" })
  title!: string;
}
