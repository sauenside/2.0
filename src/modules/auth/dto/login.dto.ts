import { Transform } from "class-transformer";
import { IsNotEmpty, IsString } from "class-validator";

export class LoginDto {
  @IsString({ message: "имя должно быть строкой" })
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsNotEmpty({ message: "имя не должно быть пустым" })
  name!: string;

  /**
   * На входе не проверяем длину и сложность: правила пароля касаются регистрации,
   * а на логине лишние подсказки только помогают подбирать.
   */
  @IsString({ message: "пароль должен быть строкой" })
  @IsNotEmpty({ message: "пароль не должен быть пустым" })
  password!: string;
}
