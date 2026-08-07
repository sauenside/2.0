import { Type } from "class-transformer";
import {
  IsArray,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from "class-validator";

export class ProductCompositeItemDto {
  @IsString({ message: "composite_id должен быть строкой" })
  @IsNotEmpty({ message: "composite_id не должен быть пустым" })
  composite_id!: string;

  @IsOptional()
  @IsInt({ message: "sort_number должен быть целым числом" })
  @Min(0, { message: "sort_number не может быть отрицательным" })
  sort_number?: number;
}

/** Полная замена набора: пустой массив очищает состав товара. */
export class SetProductCompositesDto {
  @IsArray({ message: "composites должен быть массивом" })
  @ValidateNested({ each: true })
  @Type(() => ProductCompositeItemDto)
  composites!: ProductCompositeItemDto[];
}
