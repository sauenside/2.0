import { Type } from "class-transformer";
import {
  ArrayMinSize,
  ArrayNotEmpty,
  IsArray,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from "class-validator";
import { Status } from "@/shared/database/prisma";

export class GenerateAxisDto {
  @IsString({ message: "attribute_id должен быть строкой" })
  @IsNotEmpty({ message: "attribute_id не должен быть пустым" })
  attribute_id!: string;

  @IsArray({ message: "option_ids должен быть массивом" })
  @ArrayNotEmpty({ message: "у оси должна быть хотя бы одна опция" })
  @IsString({ each: true, message: "option_ids должен содержать строки" })
  option_ids!: string[];
}

/**
 * Генерация вариантов-заготовок: система создаёт декартово произведение
 * выбранных опций по осям, пропуская уже существующие комбинации.
 */
export class GenerateVariantsDto {
  @IsArray({ message: "axes должен быть массивом" })
  @ArrayMinSize(1, { message: "нужна хотя бы одна ось" })
  @ValidateNested({ each: true })
  @Type(() => GenerateAxisDto)
  axes!: GenerateAxisDto[];

  @IsNumber({ maxDecimalPlaces: 2 }, { message: "base_price должен быть числом" })
  @Min(0, { message: "base_price не может быть отрицательным" })
  base_price!: number;

  @IsOptional()
  @IsEnum(Status, { message: "недопустимый статус" })
  status?: Status;
}
