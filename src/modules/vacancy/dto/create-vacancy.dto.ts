import { Type } from "class-transformer";
import { Transform } from "class-transformer";
import {
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from "class-validator";
import { Status } from "@/shared/database/prisma";
import { VacancyTranslationDto } from "./vacancy-translation.dto";

export class CreateVacancyDto {
  /**
   * Формат намеренно не проверяем: строгие регулярки ломаются
   * на международных номерах. Достаточно, что строка непустая и вменяемой длины.
   */
  @IsString({ message: "телефон должен быть строкой" })
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsNotEmpty({ message: "телефон не должен быть пустым" })
  @MinLength(5, { message: "телефон должен быть не короче 5 символов" })
  @MaxLength(32, { message: "телефон должен быть не длиннее 32 символов" })
  phone_number!: string;

  @IsOptional()
  @IsEnum(Status, { message: "недопустимый статус" })
  status?: Status;

  @IsOptional()
  @IsInt({ message: "sort_number должен быть целым числом" })
  @Min(0, { message: "sort_number не может быть отрицательным" })
  sort_number?: number;

  /** Обе границы необязательны: «от», «до» и «не указана» одинаково легальны. */
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 }, { message: "salary_from должен быть числом" })
  @Min(0, { message: "salary_from не может быть отрицательным" })
  salary_from?: number;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 }, { message: "salary_to должен быть числом" })
  @Min(0, { message: "salary_to не может быть отрицательным" })
  salary_to?: number;

  @IsArray({ message: "translations должен быть массивом" })
  @ArrayMinSize(1, { message: "нужен хотя бы один перевод" })
  @ValidateNested({ each: true })
  @Type(() => VacancyTranslationDto)
  translations!: VacancyTranslationDto[];
}
