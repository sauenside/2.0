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

export class ProductNoteItemDto {
  @IsString({ message: "note_id должен быть строкой" })
  @IsNotEmpty({ message: "note_id не должен быть пустым" })
  note_id!: string;

  @IsOptional()
  @IsInt({ message: "sort_number должен быть целым числом" })
  @Min(0, { message: "sort_number не может быть отрицательным" })
  sort_number?: number;
}

/** Полная замена набора: пустой массив снимает все метки с товара. */
export class SetProductNotesDto {
  @IsArray({ message: "notes должен быть массивом" })
  @ValidateNested({ each: true })
  @Type(() => ProductNoteItemDto)
  notes!: ProductNoteItemDto[];
}
