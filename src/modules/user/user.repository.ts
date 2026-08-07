import { Injectable } from "@nestjs/common";
import { PrismaService, User } from "@/shared/database/prisma";

@Injectable()
export class UserRepository {
  constructor(private readonly prisma: PrismaService) {}

  async find_by_name(name: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { name } });
  }

  async find_by_id(id: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { id } });
  }

  async update_refresh_token_hash(
    id: string,
    refresh_token_hash: string | null,
  ): Promise<void> {
    await this.prisma.user.update({
      where: { id },
      data: { refresh_token_hash },
    });
  }

  /**
   * Создаёт админа, если их сейчас меньше лимита.
   *
   * Проверка количества и вставка идут в одной транзакции под advisory-блокировкой:
   * без неё два одновременных запроса оба увидят «админов меньше лимита»
   * и создадут лишнего. Блокировка снимается вместе с транзакцией.
   *
   * Возвращает null, если лимит уже исчерпан.
   */
  async create_within_limit(
    id: string,
    name: string,
    password_hash: string,
    limit: number,
  ): Promise<User | null> {
    return this.prisma.$transaction(async (transaction) => {
      await transaction.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('user_registration'))`;

      const current_count = await transaction.user.count();

      if (current_count >= limit) {
        return null;
      }

      return transaction.user.create({
        data: { id, name, password_hash },
      });
    });
  }
}
