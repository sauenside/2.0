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

export class ProductModifierItemDto {
  @IsString({ message: "modifier_id должен быть строкой" })
  @IsNotEmpty({ message: "modifier_id не должен быть пустым" })
  modifier_id!: string;

  @IsOptional()
  @IsInt({ message: "sort_number должен быть целым числом" })
  @Min(0, { message: "sort_number не может быть отрицательным" })
  sort_number?: number;
}

/** Полная замена набора: пустой массив отвязывает все модификаторы. */
export class SetProductModifiersDto {
  @IsArray({ message: "modifiers должен быть массивом" })
  @ValidateNested({ each: true })
  @Type(() => ProductModifierItemDto)
  modifiers!: ProductModifierItemDto[];
}
