import { Transform, Type } from "class-transformer";
import {
  IsArray,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from "class-validator";
import { AttributeRole } from "@/shared/database/prisma";
import { TranslationDto } from "@/shared/common/dto";

export class AttributeValueTranslationDto extends TranslationDto {
  @IsString({ message: "text должен быть строкой" })
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsNotEmpty({ message: "text не должен быть пустым" })
  @MaxLength(500, { message: "text должен быть не длиннее 500 символов" })
  text!: string;
}

/**
 * Значение атрибута. Какое поле заполнять, определяет value_type атрибута:
 * OPTION -> option_id, NUMBER -> number_value, TEXT -> translations.
 * Соответствие проверяет сервис (в базе это же гарантируют CHECK и FK).
 */
export class AttributeValueDto {
  @IsString({ message: "attribute_id должен быть строкой" })
  @IsNotEmpty({ message: "attribute_id не должен быть пустым" })
  attribute_id!: string;

  @IsOptional()
  @IsString({ message: "option_id должен быть строкой" })
  option_id?: string;

  @IsOptional()
  @IsNumber({}, { message: "number_value должен быть числом" })
  number_value?: number;

  @IsOptional()
  @IsArray({ message: "translations должен быть массивом" })
  @ValidateNested({ each: true })
  @Type(() => AttributeValueTranslationDto)
  translations?: AttributeValueTranslationDto[];
}

/**
 * Объявление атрибута у товара: какую роль он играет.
 * AXIS — различает варианты, PRODUCT — описывает товар, VARIANT — вариант.
 */
export class ProductAttributeDto {
  @IsString({ message: "attribute_id должен быть строкой" })
  @IsNotEmpty({ message: "attribute_id не должен быть пустым" })
  attribute_id!: string;

  @IsEnum(AttributeRole, { message: "недопустимая роль атрибута" })
  role!: AttributeRole;

  @IsOptional()
  @IsNumber({}, { message: "sort_number должен быть числом" })
  sort_number?: number;
}
