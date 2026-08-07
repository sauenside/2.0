import { Transform } from "class-transformer";
import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from "class-validator";
import { ReviewType } from "@/shared/database/prisma";

export class CreateReviewDto {
  @IsString({ message: "имя должно быть строкой" })
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsNotEmpty({ message: "имя не должно быть пустым" })
  @MinLength(2, { message: "имя должно быть не короче 2 символов" })
  @MaxLength(100, { message: "имя должно быть не длиннее 100 символов" })
  name!: string;

  /**
   * Формат телефона намеренно не проверяем: строгие регулярки ломаются
   * на международных номерах. Достаточно непустой строки вменяемой длины.
   */
  @IsString({ message: "телефон должен быть строкой" })
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsNotEmpty({ message: "телефон не должен быть пустым" })
  @MinLength(5, { message: "телефон должен быть не короче 5 символов" })
  @MaxLength(32, { message: "телефон должен быть не длиннее 32 символов" })
  phone_number!: string;

  @IsEnum(ReviewType, { message: "недопустимый тип отзыва" })
  type!: ReviewType;

  @IsString({ message: "сообщение должно быть строкой" })
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsNotEmpty({ message: "сообщение не должно быть пустым" })
  @MinLength(10, { message: "сообщение должно быть не короче 10 символов" })
  @MaxLength(2000, { message: "сообщение должно быть не длиннее 2000 символов" })
  message!: string;

  /** Оценка необязательна: отзыв без звёзд легален (зеркалит review_rating_check). */
  @IsOptional()
  @IsInt({ message: "оценка должна быть целым числом" })
  @Min(1, { message: "оценка должна быть не меньше 1" })
  @Max(5, { message: "оценка должна быть не больше 5" })
  rating?: number;
}
