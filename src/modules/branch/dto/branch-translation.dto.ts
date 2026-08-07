import { Transform } from "class-transformer";
import { IsNotEmpty, IsString, MaxLength } from "class-validator";
import { DescriptionTranslationDto } from "@/shared/common/dto";

/**
 * Наследует name (120) и необязательное description, добавляет адрес.
 * Адрес в схеме NOT NULL — филиал без адреса не филиал.
 */
export class BranchTranslationDto extends DescriptionTranslationDto {
  @IsString({ message: "адрес должен быть строкой" })
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsNotEmpty({ message: "адрес не должен быть пустым" })
  @MaxLength(300, { message: "адрес должен быть не длиннее 300 символов" })
  address!: string;
}
