import { Transform, Type } from "class-transformer";
import {
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from "class-validator";
import { MediaType, Status } from "@/shared/database/prisma";
import { TranslationDto } from "@/shared/common/dto";
import { AttributeValueDto, ProductAttributeDto } from "./attribute-value.dto";
import { CreateVariantDto } from "./variant.dto";

export class ProductTranslationDto extends TranslationDto {
  @IsString({ message: "название должно быть строкой" })
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsNotEmpty({ message: "название не должно быть пустым" })
  @MaxLength(200, { message: "название должно быть не длиннее 200 символов" })
  name!: string;

  @IsOptional()
  @IsString({ message: "описание должно быть строкой" })
  @MaxLength(4000, { message: "описание должно быть не длиннее 4000 символов" })
  description?: string;
}

export class CreateProductDto {
  @IsString({ message: "category_id должен быть строкой" })
  @IsNotEmpty({ message: "category_id не должен быть пустым" })
  category_id!: string;

  @IsOptional()
  @IsEnum(Status, { message: "недопустимый статус" })
  status?: Status;

  @IsOptional()
  @IsEnum(MediaType, { message: "недопустимый тип медиа" })
  media_type?: MediaType;

  @IsOptional()
  @IsString({ message: "picture должен быть строкой" })
  picture?: string;

  @IsOptional()
  @IsString({ message: "emoji должен быть строкой" })
  emoji?: string;

  @IsOptional()
  @IsArray({ message: "gallery должен быть массивом" })
  @IsString({ each: true, message: "gallery должен содержать строки" })
  gallery?: string[];

  @IsOptional()
  @IsInt({ message: "sort_number должен быть целым числом" })
  @Min(0, { message: "sort_number не может быть отрицательным" })
  sort_number?: number;

  /** Минуты от полуночи: 600 — 10:00. from > to означает ночной интервал. */
  @IsOptional()
  @IsInt({ message: "available_from должен быть целым числом минут" })
  @Min(0, { message: "available_from не может быть отрицательным" })
  @Max(1439, { message: "available_from должен быть меньше 1440" })
  available_from?: number;

  @IsOptional()
  @IsInt({ message: "available_to должен быть целым числом минут" })
  @Min(0, { message: "available_to не может быть отрицательным" })
  @Max(1439, { message: "available_to должен быть меньше 1440" })
  available_to?: number;

  @IsArray({ message: "translations должен быть массивом" })
  @ArrayMinSize(1, { message: "нужен хотя бы один перевод" })
  @ValidateNested({ each: true })
  @Type(() => ProductTranslationDto)
  translations!: ProductTranslationDto[];

  /** У товара цена только на вариантах, поэтому минимум один обязателен. */
  @IsArray({ message: "variants должен быть массивом" })
  @ArrayMinSize(1, { message: "нужен хотя бы один вариант" })
  @ValidateNested({ each: true })
  @Type(() => CreateVariantDto)
  variants!: CreateVariantDto[];

  @IsOptional()
  @IsArray({ message: "attributes должен быть массивом" })
  @ValidateNested({ each: true })
  @Type(() => ProductAttributeDto)
  attributes?: ProductAttributeDto[];

  @IsOptional()
  @IsArray({ message: "attribute_values должен быть массивом" })
  @ValidateNested({ each: true })
  @Type(() => AttributeValueDto)
  attribute_values?: AttributeValueDto[];
}
