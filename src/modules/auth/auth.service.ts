import {
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import { hash, verify } from "@node-rs/argon2";
import { CookieOptions } from "express";
import { UserService } from "@/modules/user/user.service";
import { LoginDto } from "./dto/login.dto";
import { RegisterDto } from "./dto/register.dto";
import { AuthResult } from "./types/auth-result.type";
import { JwtPayload } from "./types/jwt-payload.type";

@Injectable()
export class AuthService {
  constructor(
    private readonly user_service: UserService,
    private readonly jwt_service: JwtService,
    private readonly config: ConfigService,
  ) {}

  async register(dto: RegisterDto): Promise<AuthResult> {
    const password_hash = await this.hash_secret(dto.password);
    const user = await this.user_service.create_within_limit(
      dto.name,
      password_hash,
    );

    if (!user) {
      throw new ForbiddenException("лимит администраторов исчерпан");
    }

    return this.issue_tokens(user.id, user.name);
  }

  async login(dto: LoginDto): Promise<AuthResult> {
    const user = await this.user_service.find_by_name(dto.name);

    if (!user) {
      // Тратим столько же времени, сколько на проверку существующего пароля,
      // чтобы по длительности ответа нельзя было узнать, есть ли такое имя.
      await this.hash_secret(dto.password);
      throw new UnauthorizedException("неверное имя или пароль");
    }

    const is_password_valid = await verify(user.password_hash, dto.password);

    if (!is_password_valid) {
      throw new UnauthorizedException("неверное имя или пароль");
    }

    // Вход перезаписывает refresh-хеш — прежняя сессия сразу становится недействительной.
    return this.issue_tokens(user.id, user.name);
  }

  /**
   * Ротация: каждый refresh выдаёт новую пару и перезаписывает хеш.
   *
   * Если предъявленный токен не совпал с хешем — это либо уже использованный
   * (украденный) токен, либо подделка. В обоих случаях гасим сессию целиком.
   */
  async refresh(user_id: string, refresh_token: string): Promise<AuthResult> {
    const user = await this.user_service.find_by_id(user_id);

    if (!user?.refresh_token_hash) {
      throw new UnauthorizedException("сессия не найдена");
    }

    const is_token_valid = await verify(user.refresh_token_hash, refresh_token);

    if (!is_token_valid) {
      await this.user_service.update_refresh_token_hash(user.id, null);
      throw new UnauthorizedException("сессия недействительна");
    }

    return this.issue_tokens(user.id, user.name);
  }

  async logout(user_id: string): Promise<void> {
    await this.user_service.update_refresh_token_hash(user_id, null);
  }

  get_refresh_cookie_name(): string {
    return this.config.getOrThrow<string>("REFRESH_COOKIE_NAME");
  }

  get_refresh_cookie_options(): CookieOptions {
    const domain = this.config.get<string>("REFRESH_COOKIE_DOMAIN");

    return {
      httpOnly: true,
      secure: this.config.getOrThrow<string>("REFRESH_COOKIE_SECURE") === "true",
      sameSite: this.config.getOrThrow<string>(
        "REFRESH_COOKIE_SAME_SITE",
      ) as CookieOptions["sameSite"],
      path: this.config.getOrThrow<string>("REFRESH_COOKIE_PATH"),
      maxAge: Number(this.config.getOrThrow<string>("JWT_REFRESH_TTL")) * 1000,
      ...(domain ? { domain } : {}),
    };
  }

  private async issue_tokens(id: string, name: string): Promise<AuthResult> {
    const payload: JwtPayload = { sub: id, name };

    const [access_token, refresh_token] = await Promise.all([
      this.jwt_service.signAsync(payload, {
        secret: this.config.getOrThrow<string>("JWT_ACCESS_SECRET"),
        expiresIn: Number(this.config.getOrThrow<string>("JWT_ACCESS_TTL")),
      }),
      this.jwt_service.signAsync(payload, {
        secret: this.config.getOrThrow<string>("JWT_REFRESH_SECRET"),
        expiresIn: Number(this.config.getOrThrow<string>("JWT_REFRESH_TTL")),
      }),
    ]);

    await this.user_service.update_refresh_token_hash(
      id,
      await this.hash_secret(refresh_token),
    );

    return { access_token, refresh_token, user: { id, name } };
  }

  private async hash_secret(secret: string): Promise<string> {
    return hash(secret, {
      memoryCost: Number(this.config.getOrThrow<string>("ARGON2_MEMORY_COST")),
      timeCost: Number(this.config.getOrThrow<string>("ARGON2_TIME_COST")),
      parallelism: Number(this.config.getOrThrow<string>("ARGON2_PARALLELISM")),
    });
  }
}
