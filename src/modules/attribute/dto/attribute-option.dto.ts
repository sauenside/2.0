import { Type } from "class-transformer";
import {
  ArrayMinSize,
  IsArray,
  IsInt,
  IsOptional,
  Min,
  ValidateNested,
} from "class-validator";
import { PartialType } from "@nestjs/mapped-types";
import { NameTranslationDto } from "@/shared/common/dto";

export class CreateAttributeOptionDto {
  @IsOptional()
  @IsInt({ message: "sort_number должен быть целым числом" })
  @Min(0, { message: "sort_number не может быть отрицательным" })
  sort_number?: number;

  @IsArray({ message: "translations должен быть массивом" })
  @ArrayMinSize(1, { message: "нужен хотя бы один перевод" })
  @ValidateNested({ each: true })
  @Type(() => NameTranslationDto)
  translations!: NameTranslationDto[];
}

export class UpdateAttributeOptionDto extends PartialType(
  CreateAttributeOptionDto,
) {}
