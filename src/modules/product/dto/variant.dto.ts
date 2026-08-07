import { PartialType } from "@nestjs/mapped-types";
import { Type } from "class-transformer";
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from "class-validator";
import { Status } from "@/shared/database/prisma";
import { NameTranslationDto } from "@/shared/common/dto";
import { AttributeValueDto } from "./attribute-value.dto";

export class CreateVariantDto {
  @IsNumber({ maxDecimalPlaces: 2 }, { message: "цена должна быть числом" })
  @Min(0, { message: "цена не может быть отрицательной" })
  price!: number;

  @IsOptional()
  @IsEnum(Status, { message: "недопустимый статус" })
  status?: Status;

  @IsOptional()
  @IsString({ message: "picture должен быть строкой" })
  picture?: string;

  @IsOptional()
  @IsArray({ message: "gallery должен быть массивом" })
  @IsString({ each: true, message: "gallery должен содержать строки" })
  gallery?: string[];

  /** Время ожидания в минутах: 90 — полтора часа, 2880 — двое суток. */
  @IsOptional()
  @IsInt({ message: "wait должен быть целым числом минут" })
  @Min(0, { message: "wait не может быть отрицательным" })
  wait?: number;

  @IsOptional()
  @IsInt({ message: "sort_number должен быть целым числом" })
  @Min(0, { message: "sort_number не может быть отрицательным" })
  sort_number?: number;

  @IsOptional()
  @IsBoolean({ message: "is_default должен быть булевым" })
  is_default?: boolean;

  /**
   * Имя варианта необязательно: по умолчанию оно = комбинация осей
   * («чёрный, S»), которую собирает фронт. Кастомное имя — по желанию.
   */
  @IsOptional()
  @IsArray({ message: "translations должен быть массивом" })
  @ValidateNested({ each: true })
  @Type(() => NameTranslationDto)
  translations?: NameTranslationDto[];

  @IsOptional()
  @IsArray({ message: "attribute_values должен быть массивом" })
  @ValidateNested({ each: true })
  @Type(() => AttributeValueDto)
  attribute_values?: AttributeValueDto[];
}

export class UpdateVariantDto extends PartialType(CreateVariantDto) {}
