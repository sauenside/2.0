import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { nanoid } from "nanoid";
import { User } from "@/shared/database/prisma";
import { UserRepository } from "./user.repository";

@Injectable()
export class UserService {
  constructor(
    private readonly user_repository: UserRepository,
    private readonly config: ConfigService,
  ) {}

  async find_by_name(name: string): Promise<User | null> {
    return this.user_repository.find_by_name(name);
  }

  async find_by_id(id: string): Promise<User | null> {
    return this.user_repository.find_by_id(id);
  }

  async update_refresh_token_hash(
    id: string,
    refresh_token_hash: string | null,
  ): Promise<void> {
    await this.user_repository.update_refresh_token_hash(
      id,
      refresh_token_hash,
    );
  }

  /**
   * Создаёт админа с учётом ADMIN_LIMIT.
   * Возвращает null, если лимит исчерпан — решение о статусе ответа за вызывающим.
   */
  async create_within_limit(
    name: string,
    password_hash: string,
  ): Promise<User | null> {
    const limit = this.config.getOrThrow<number>("ADMIN_LIMIT");

    return this.user_repository.create_within_limit(
      nanoid(),
      name,
      password_hash,
      Number(limit),
    );
  }
}
