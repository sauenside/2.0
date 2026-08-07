import { Transform } from "class-transformer";
import { IsNotEmpty, IsString, MaxLength } from "class-validator";
import { TitleTranslationDto } from "@/shared/common/dto";

/**
 * DescriptionTranslationDto не подходит: там описание опциональное,
 * а в схеме вакансии оно NOT NULL.
 */
export class VacancyTranslationDto extends TitleTranslationDto {
  @IsString({ message: "описание должно быть строкой" })
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsNotEmpty({ message: "описание не должно быть пустым" })
  @MaxLength(5000, { message: "описание должно быть не длиннее 5000 символов" })
  description!: string;
}
