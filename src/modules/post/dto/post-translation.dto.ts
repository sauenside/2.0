import { Transform } from "class-transformer";
import { IsNotEmpty, IsString, MaxLength } from "class-validator";
import { TitleTranslationDto } from "@/shared/common/dto";

export class PostTranslationDto extends TitleTranslationDto {
  /** Тело статьи. В базе это text без ограничения, лимит наш. */
  @IsString({ message: "текст должен быть строкой" })
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsNotEmpty({ message: "текст не должен быть пустым" })
  @MaxLength(50000, { message: "текст должен быть не длиннее 50000 символов" })
  content!: string;
}
