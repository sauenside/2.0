import { IsEnum, IsUrl } from "class-validator";
import { SocialNetworkType } from "@/shared/common/enums";

/**
 * Ссылка на соцсеть. Именно здесь SocialNetworkType наконец начинает
 * работать: до этого он лежал в проекте и ничего не типизировал.
 */
export class SocialNetworkDto {
  @IsEnum(SocialNetworkType, { message: "недопустимая соцсеть" })
  type!: SocialNetworkType;

  @IsUrl({}, { message: "ссылка должна быть корректным URL" })
  url!: string;
}
