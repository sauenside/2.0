import { Type } from "class-transformer";
import {
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from "class-validator";
import { Status } from "@/shared/database/prisma";
import { DescriptionTranslationDto } from "@/shared/common/dto";

export class CreateCompositeDto {
  /** Картинки у состава нет — только эмодзи, и то необязательное. */
  @IsOptional()
  @IsString({ message: "emoji должен быть строкой" })
  emoji?: string;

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
  @Type(() => DescriptionTranslationDto)
  translations!: DescriptionTranslationDto[];
}
