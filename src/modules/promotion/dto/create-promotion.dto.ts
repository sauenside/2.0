import { Type } from "class-transformer";
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsEnum,
  IsNumber,
  IsOptional,
  Min,
  ValidateNested,
} from "class-validator";
import { PromotionType, Status } from "@/shared/database/prisma";
import { NameTranslationDto } from "@/shared/common/dto";

export class CreatePromotionDto {
  @IsEnum(PromotionType, { message: "недопустимый тип акции" })
  type!: PromotionType;

  /**
   * Для PERCENTAGE это проценты (не больше 100), для FIXED — сумма.
   * Верхнюю границу процента проверяет сервис и CHECK в базе.
   */
  @IsNumber({ maxDecimalPlaces: 2 }, { message: "значение должно быть числом" })
  @Min(0, { message: "значение не может быть отрицательным" })
  value!: number;

  @IsDateString({}, { message: "starts_at должен быть датой в формате ISO" })
  starts_at!: string;

  /** Пусто — бессрочная акция. */
  @IsOptional()
  @IsDateString({}, { message: "ends_at должен быть датой в формате ISO" })
  ends_at?: string;

  @IsOptional()
  @IsEnum(Status, { message: "недопустимый статус" })
  status?: Status;

  @IsArray({ message: "translations должен быть массивом" })
  @ArrayMinSize(1, { message: "нужен хотя бы один перевод" })
  @ValidateNested({ each: true })
  @Type(() => NameTranslationDto)
  translations!: NameTranslationDto[];
}
