import { IsNotEmpty, IsString } from "class-validator";

/** Акция всегда одна, поэтому это не набор, а одно значение. */
export class SetPromotionDto {
  @IsString({ message: "promotion_id должен быть строкой" })
  @IsNotEmpty({ message: "promotion_id не должен быть пустым" })
  promotion_id!: string;
}
