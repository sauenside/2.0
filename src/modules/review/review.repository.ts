import { Injectable } from "@nestjs/common";
import {
  Prisma,
  PrismaService,
  Review,
  ReviewStatus,
  ReviewType,
} from "@/shared/database/prisma";

@Injectable()
export class ReviewRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Создаёт отзыв, если по этому номеру их сейчас меньше лимита.
   *
   * Подсчёт и вставка идут в одной транзакции под advisory-блокировкой по
   * номеру: без неё два одновременных запроса с одного номера оба увидят
   * «отзывов меньше лимита» и создадут лишний. Блокировка берётся по номеру,
   * а не глобально, чтобы разные номера не ждали друг друга.
   *
   * Лимит считает все отзывы номера в любом статусе — удаление отзыва
   * освобождает слот. Возвращает null, если лимит уже исчерпан.
   */
  async create_within_limit(
    data: Prisma.ReviewCreateInput,
    limit: number,
  ): Promise<Review | null> {
    const lock_key = `review_submit:${data.phone_number}`;

    return this.prisma.$transaction(async (transaction) => {
      await transaction.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${lock_key}))`;

      const current_count = await transaction.review.count({
        where: { phone_number: data.phone_number },
      });

      if (current_count >= limit) {
        return null;
      }

      return transaction.review.create({ data });
    });
  }

  async find_public_page(params: {
    type?: ReviewType;
    limit: number;
    offset: number;
  }): Promise<{ items: Review[]; total: number }> {
    const where: Prisma.ReviewWhereInput = {
      status: ReviewStatus.APPROVED,
      ...(params.type ? { type: params.type } : {}),
    };

    return this.find_page(where, params.limit, params.offset);
  }

  async find_admin_page(params: {
    status?: ReviewStatus;
    type?: ReviewType;
    limit: number;
    offset: number;
  }): Promise<{ items: Review[]; total: number }> {
    const where: Prisma.ReviewWhereInput = {
      ...(params.status ? { status: params.status } : {}),
      ...(params.type ? { type: params.type } : {}),
    };

    return this.find_page(where, params.limit, params.offset);
  }

  async find_by_id(id: string): Promise<Review | null> {
    return this.prisma.review.findUnique({ where: { id } });
  }

  async update_status(id: string, status: ReviewStatus): Promise<Review> {
    return this.prisma.review.update({ where: { id }, data: { status } });
  }

  async delete(id: string): Promise<void> {
    await this.prisma.review.delete({ where: { id } });
  }

  private async find_page(
    where: Prisma.ReviewWhereInput,
    limit: number,
    offset: number,
  ): Promise<{ items: Review[]; total: number }> {
    const [items, total] = await Promise.all([
      this.prisma.review.findMany({
        where,
        orderBy: { created_at: "desc" },
        take: limit,
        skip: offset,
      }),
      this.prisma.review.count({ where }),
    ]);

    return { items, total };
  }
}
