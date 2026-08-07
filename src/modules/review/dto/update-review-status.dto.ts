import { IsEnum } from "class-validator";
import { ReviewStatus } from "@/shared/database/prisma";

/** Админ управляет отзывом только через статус — текст автора не редактируется. */
export class UpdateReviewStatusDto {
  @IsEnum(ReviewStatus, { message: "недопустимый статус" })
  status!: ReviewStatus;
}
