import { Type } from "class-transformer";
import {
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsInt,
  IsOptional,
  Min,
  ValidateNested,
} from "class-validator";
import { Status } from "@/shared/database/prisma";
import { NameTranslationDto } from "@/shared/common/dto";

export class CreateModifierDto {
  /** Обязательность группы выводится отсюда: minimum > 0 значит «обязательно». */
  @IsOptional()
  @IsInt({ message: "minimum должен быть целым числом" })
  @Min(0, { message: "minimum не может быть отрицательным" })
  minimum?: number;

  @IsInt({ message: "maximum должен быть целым числом" })
  @Min(1, { message: "maximum должен быть не меньше 1" })
  maximum!: number;

  @IsOptional()
  @IsEnum(Status, { message: "недопустимый статус" })
  status?: Status;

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
