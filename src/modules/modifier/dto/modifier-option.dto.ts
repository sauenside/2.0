import { PartialType } from "@nestjs/mapped-types";
import {
  IsBoolean,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from "class-validator";

/**
 * Опция ссылается ровно на одну сущность: состав, товар или вариант.
 * Собственного названия у неё нет — подпись берётся у цели, поэтому
 * переводов здесь тоже нет.
 */
export class CreateModifierOptionDto {
  @IsOptional()
  @IsString({ message: "composite_id должен быть строкой" })
  composite_id?: string;

  @IsOptional()
  @IsString({ message: "product_id должен быть строкой" })
  product_id?: string;

  @IsOptional()
  @IsString({ message: "variant_id должен быть строкой" })
  variant_id?: string;

  @IsOptional()
  @IsInt({ message: "quantity должен быть целым числом" })
  @Min(1, { message: "quantity должен быть не меньше 1" })
  quantity?: number;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 }, { message: "цена должна быть числом" })
  @Min(0, { message: "цена не может быть отрицательной" })
  price?: number;

  @IsOptional()
  @IsBoolean({ message: "is_default_chosen должен быть булевым" })
  is_default_chosen?: boolean;

  @IsOptional()
  @IsInt({ message: "sort_number должен быть целым числом" })
  @Min(0, { message: "sort_number не может быть отрицательным" })
  sort_number?: number;
}

export class UpdateModifierOptionDto extends PartialType(
  CreateModifierOptionDto,
) {}
