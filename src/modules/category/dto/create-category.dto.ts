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
import { MediaType, Status } from "@/shared/database/prisma";
import { NameTranslationDto } from "@/shared/common/dto";

export class CreateCategoryDto {
  @IsOptional()
  @IsString({ message: "parent_id должен быть строкой" })
  parent_id?: string;

  @IsOptional()
  @IsEnum(Status, { message: "недопустимый статус" })
  status?: Status;

  @IsOptional()
  @IsEnum(MediaType, { message: "недопустимый тип медиа" })
  media_type?: MediaType;

  /**
   * Соответствие media_type и заполненного поля проверяется в сервисе:
   * там доступно итоговое состояние записи, а не только тело запроса.
   */
  @IsOptional()
  @IsString({ message: "picture должен быть строкой" })
  picture?: string;

  @IsOptional()
  @IsString({ message: "emoji должен быть строкой" })
  emoji?: string;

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
