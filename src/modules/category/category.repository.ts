import { Injectable } from "@nestjs/common";
import { nanoid } from "nanoid";
import {
  Category,
  CategoryTranslation,
  Prisma,
  PrismaService,
  Status,
} from "@/shared/database/prisma";

export type CategoryWithTranslations = Category & {
  translations: CategoryTranslation[];
};

@Injectable()
export class CategoryRepository {
  constructor(private readonly prisma: PrismaService) {}

  async find_many(
    statuses: Status[],
  ): Promise<CategoryWithTranslations[]> {
    return this.prisma.category.findMany({
      where: { status: { in: statuses } },
      include: { translations: true },
      orderBy: [{ sort_number: "asc" }, { created_at: "asc" }],
    });
  }

  async find_by_id(id: string): Promise<CategoryWithTranslations | null> {
    return this.prisma.category.findUnique({
      where: { id },
      include: { translations: true },
    });
  }

  async exists(id: string): Promise<boolean> {
    const count = await this.prisma.category.count({ where: { id } });
    return count > 0;
  }

  async count_children(parent_id: string): Promise<number> {
    return this.prisma.category.count({ where: { parent_id } });
  }

  async count_products(category_id: string): Promise<number> {
    return this.prisma.product.count({ where: { category_id } });
  }

  async create(
    data: Prisma.CategoryCreateInput,
  ): Promise<CategoryWithTranslations> {
    return this.prisma.category.create({
      data,
      include: { translations: true },
    });
  }

  /**
   * Обновление в транзакции: если пришли переводы, старый набор полностью
   * заменяется новым — иначе остались бы записи на языках, которых больше нет.
   */
  async update(
    id: string,
    data: Prisma.CategoryUpdateInput,
    translations?: { language: CategoryTranslation["language"]; name: string }[],
  ): Promise<CategoryWithTranslations> {
    return this.prisma.$transaction(async (transaction) => {
      if (translations) {
        await transaction.categoryTranslation.deleteMany({
          where: { category_id: id },
        });
        await transaction.categoryTranslation.createMany({
          data: translations.map((translation) => ({
            id: nanoid(),
            category_id: id,
            language: translation.language,
            name: translation.name,
          })),
        });
      }

      return transaction.category.update({
        where: { id },
        data,
        include: { translations: true },
      });
    });
  }

  async delete(id: string): Promise<void> {
    await this.prisma.category.delete({ where: { id } });
  }
}
