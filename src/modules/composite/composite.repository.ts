import { Injectable } from "@nestjs/common";
import { nanoid } from "nanoid";
import { Language, Prisma, PrismaService, Status } from "@/shared/database/prisma";

const COMPOSITE_INCLUDE = {
  translations: true,
} satisfies Prisma.CompositeInclude;

export type CompositeWithTranslations = Prisma.CompositeGetPayload<{
  include: typeof COMPOSITE_INCLUDE;
}>;

@Injectable()
export class CompositeRepository {
  constructor(private readonly prisma: PrismaService) {}

  async find_many(statuses: Status[]): Promise<CompositeWithTranslations[]> {
    return this.prisma.composite.findMany({
      where: { status: { in: statuses } },
      include: COMPOSITE_INCLUDE,
      orderBy: [{ sort_number: "asc" }, { created_at: "asc" }],
    });
  }

  async find_by_id(id: string): Promise<CompositeWithTranslations | null> {
    return this.prisma.composite.findUnique({
      where: { id },
      include: COMPOSITE_INCLUDE,
    });
  }

  async exists(id: string): Promise<boolean> {
    const count = await this.prisma.composite.count({ where: { id } });
    return count > 0;
  }

  async create(
    data: Prisma.CompositeCreateInput,
  ): Promise<CompositeWithTranslations> {
    return this.prisma.composite.create({ data, include: COMPOSITE_INCLUDE });
  }

  async update(
    id: string,
    data: Prisma.CompositeUpdateInput,
    translations?: { language: Language; name: string; description?: string }[],
  ): Promise<CompositeWithTranslations> {
    return this.prisma.$transaction(async (transaction) => {
      if (translations) {
        await transaction.compositeTranslation.deleteMany({
          where: { composite_id: id },
        });
        await transaction.compositeTranslation.createMany({
          data: translations.map((translation) => ({
            id: nanoid(),
            composite_id: id,
            language: translation.language,
            name: translation.name,
            description: translation.description,
          })),
        });
      }

      return transaction.composite.update({
        where: { id },
        data,
        include: COMPOSITE_INCLUDE,
      });
    });
  }

  async delete(id: string): Promise<void> {
    await this.prisma.composite.delete({ where: { id } });
  }

  /**
   * Обе стороны считаем отдельно: в схеме и связь с товаром, и опция
   * модификатора стоят на Cascade — без проверки удаление молча снесло бы
   * и состав товара, и пункт модификатора.
   */
  async count_product_links(composite_id: string): Promise<number> {
    return this.prisma.productComposite.count({ where: { composite_id } });
  }

  async count_modifier_option_links(composite_id: string): Promise<number> {
    return this.prisma.modifierOption.count({ where: { composite_id } });
  }

  // --- связь с товаром ---

  async find_product_composites(product_id: string) {
    return this.prisma.productComposite.findMany({
      where: { product_id },
      include: { composite: { include: COMPOSITE_INCLUDE } },
      orderBy: { sort_number: "asc" },
    });
  }

  async set_product_composites(
    product_id: string,
    items: { composite_id: string; sort_number?: number }[],
  ): Promise<void> {
    await this.prisma.$transaction(async (transaction) => {
      await transaction.productComposite.deleteMany({ where: { product_id } });

      if (items.length > 0) {
        await transaction.productComposite.createMany({
          data: items.map((item) => ({
            product_id,
            composite_id: item.composite_id,
            sort_number: item.sort_number ?? 0,
          })),
        });
      }
    });
  }

  async count_existing_composites(ids: string[]): Promise<number> {
    return this.prisma.composite.count({ where: { id: { in: ids } } });
  }
}
