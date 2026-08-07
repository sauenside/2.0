import { Transform } from "class-transformer";
import { IsNotEmpty, IsString, MaxLength, MinLength } from "class-validator";

/**
 * Декораторы вычисляются при загрузке модуля, до инициализации ConfigService,
 * поэтому значение берём напрямую из process.env (dotenv подключён первой
 * строкой main.ts).
 */
const PASSWORD_MIN_LENGTH = Number(process.env.PASSWORD_MIN_LENGTH ?? 8);

export class RegisterDto {
  @IsString({ message: "имя должно быть строкой" })
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsNotEmpty({ message: "имя не должно быть пустым" })
  @MinLength(3, { message: "имя должно быть не короче 3 символов" })
  @MaxLength(32, { message: "имя должно быть не длиннее 32 символов" })
  name!: string;

  @IsString({ message: "пароль должен быть строкой" })
  @MinLength(PASSWORD_MIN_LENGTH, {
    message: `пароль должен быть не короче ${PASSWORD_MIN_LENGTH} символов`,
  })
  @MaxLength(128, { message: "пароль должен быть не длиннее 128 символов" })
  password!: string;
}
