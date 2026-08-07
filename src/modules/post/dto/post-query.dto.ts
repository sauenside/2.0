import { IsEnum, IsOptional } from "class-validator";
import { PostType } from "@/shared/database/prisma";
import { PaginationQueryDto } from "@/shared/common/dto";

/** Все три типа живут в одном списке, разделяет их фильтр. */
export class PostQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsEnum(PostType, { message: "недопустимый тип публикации" })
  type?: PostType;
}
