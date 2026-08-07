import { IsEnum, IsOptional } from "class-validator";
import { ReviewStatus, ReviewType } from "@/shared/database/prisma";
import { PaginationQueryDto } from "@/shared/common/dto";

/** Админский список: пагинация плюс фильтры по статусу и типу. */
export class AdminReviewQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsEnum(ReviewStatus, { message: "недопустимый статус" })
  status?: ReviewStatus;

  @IsOptional()
  @IsEnum(ReviewType, { message: "недопустимый тип отзыва" })
  type?: ReviewType;
}
