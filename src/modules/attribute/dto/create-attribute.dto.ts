import { Type } from "class-transformer";
import {
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsOptional,
  ValidateNested,
} from "class-validator";
import { AttributeValueType, Status } from "@/shared/database/prisma";
import { NameTranslationDto } from "@/shared/common/dto";

export class CreateAttributeDto {
  @IsEnum(AttributeValueType, { message: "недопустимый тип значения" })
  value_type!: AttributeValueType;

  @IsOptional()
  @IsEnum(Status, { message: "недопустимый статус" })
  status?: Status;

  @IsArray({ message: "translations должен быть массивом" })
  @ArrayMinSize(1, { message: "нужен хотя бы один перевод" })
  @ValidateNested({ each: true })
  @Type(() => NameTranslationDto)
  translations!: NameTranslationDto[];
}
