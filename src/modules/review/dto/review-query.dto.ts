import { IsEnum, IsOptional } from "class-validator";
import { ReviewType } from "@/shared/database/prisma";
import { PaginationQueryDto } from "@/shared/common/dto";

/** Публичный список: пагинация плюс необязательный фильтр по типу. */
export class ReviewQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsEnum(ReviewType, { message: "недопустимый тип отзыва" })
  type?: ReviewType;
}
