import { OmitType, PartialType } from "@nestjs/mapped-types";
import {
  ArrayNotContains,
  IsArray,
  IsString,
} from "class-validator";
import { CreateProductDto } from "./create-product.dto";

/**
 * Варианты через PATCH товара не меняются: у них свои эндпоинты
 * (/secret/products/:id/variants), иначе непонятно, что делать
 * с правилом «минимум один вариант» при частичной замене.
 */
export class UpdateProductDto extends PartialType(
  OmitType(CreateProductDto, ["variants"] as const),
) {}

/** Полная замена набора рекомендаций. Пустой массив очищает список. */
export class SetRecommendationsDto {
  @IsArray({ message: "product_ids должен быть массивом" })
  @IsString({ each: true, message: "product_ids должен содержать строки" })
  @ArrayNotContains([""], { message: "product_ids не должен содержать пустые строки" })
  product_ids!: string[];
}
