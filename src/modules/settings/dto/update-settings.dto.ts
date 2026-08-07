import { Transform } from "class-transformer";
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
} from "class-validator";
import { Language } from "@/shared/database/prisma";

/**
 * Все поля необязательны — это точечное редактирование одной строки.
 * default_branch_id принимает null отдельно от отсутствия: null очищает
 * филиал по умолчанию, отсутствие поля оставляет его прежним.
 */
export class UpdateSettingsDto {
  @IsOptional()
  @IsEnum(Language, { message: "недопустимый язык" })
  default_language?: Language;

  @IsOptional()
  @IsString({ message: "default_branch_id должен быть строкой" })
  @Transform(({ value }) =>
    typeof value === "string" ? value.trim() : value,
  )
  default_branch_id?: string | null;

  @IsOptional()
  @IsBoolean({ message: "reviews_enabled должен быть булевым" })
  reviews_enabled?: boolean;

  @IsOptional()
  @IsInt({ message: "review_limit_per_phone должен быть целым числом" })
  @Min(1, { message: "review_limit_per_phone должен быть не меньше 1" })
  @Max(100, { message: "review_limit_per_phone должен быть не больше 100" })
  review_limit_per_phone?: number;
}
