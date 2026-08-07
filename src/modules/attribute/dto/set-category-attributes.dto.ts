import { Type } from "class-transformer";
import {
  IsArray,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from "class-validator";
import { AttributeRole } from "@/shared/database/prisma";

export class CategoryAttributeItemDto {
  @IsString({ message: "attribute_id должен быть строкой" })
  @IsNotEmpty({ message: "attribute_id не должен быть пустым" })
  attribute_id!: string;

  /** Роль по умолчанию для товаров категории (наследуется при создании товара). */
  @IsEnum(AttributeRole, { message: "недопустимая роль атрибута" })
  role!: AttributeRole;

  @IsOptional()
  @IsInt({ message: "sort_number должен быть целым числом" })
  @Min(0, { message: "sort_number не может быть отрицательным" })
  sort_number?: number;
}

/**
 * Полная замена набора: что прислали — то и остаётся у категории.
 * Пустой массив отвязывает все атрибуты.
 */
export class SetCategoryAttributesDto {
  @IsArray({ message: "attributes должен быть массивом" })
  @ValidateNested({ each: true })
  @Type(() => CategoryAttributeItemDto)
  attributes!: CategoryAttributeItemDto[];
}
