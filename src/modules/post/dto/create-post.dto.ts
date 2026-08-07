import { Type } from "class-transformer";
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from "class-validator";
import { PostType, Status } from "@/shared/database/prisma";
import { PostTranslationDto } from "./post-translation.dto";

export class CreatePostDto {
  @IsEnum(PostType, { message: "недопустимый тип публикации" })
  type!: PostType;

  @IsOptional()
  @IsString({ message: "picture должен быть строкой" })
  picture?: string;

  @IsOptional()
  @IsArray({ message: "gallery должен быть массивом" })
  @IsString({ each: true, message: "gallery должен содержать строки" })
  gallery?: string[];

  @IsOptional()
  @IsEnum(Status, { message: "недопустимый статус" })
  status?: Status;

  /**
   * Дата публикации показывается читателю, но на видимость не влияет —
   * её определяет только status.
   */
  @IsOptional()
  @IsDateString({}, { message: "published_at должен быть датой в формате ISO" })
  published_at?: string;

  @IsOptional()
  @IsInt({ message: "sort_number должен быть целым числом" })
  @Min(0, { message: "sort_number не может быть отрицательным" })
  sort_number?: number;

  @IsArray({ message: "translations должен быть массивом" })
  @ArrayMinSize(1, { message: "нужен хотя бы один перевод" })
  @ValidateNested({ each: true })
  @Type(() => PostTranslationDto)
  translations!: PostTranslationDto[];
}
