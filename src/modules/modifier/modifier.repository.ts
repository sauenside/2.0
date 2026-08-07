import { Injectable } from "@nestjs/common";
import { nanoid } from "nanoid";
import { Language, Prisma, PrismaService, Status } from "@/shared/database/prisma";

/**
 * У опции нет своего названия — подпись берётся у цели, поэтому вместе
 * с опциями всегда тянем переводы товара/варианта. Разворачиваем на один
 * уровень: без вариантов и модификаторов самой цели, иначе рекурсия.
 */
const MODIFIER_INCLUDE = {
  translations: true,
  options: {
    include: {
      product: { include: { translations: true } },
      variant: { include: { translations: true } },
      composite: { include: { translations: true } },
    },
    orderBy: [{ sort_number: "asc" }, { created_at: "asc" }],
  },
} satisfies Prisma.ModifierInclude;

export type ModifierWithRelations = Prisma.ModifierGetPayload<{
  include: typeof MODIFIER_INCLUDE;
}>;

@Injectable()
export class ModifierRepository {
  constructor(private readonly prisma: PrismaService) {}

  async find_many(statuses: Status[]): Promise<ModifierWithRelations[]> {
    return this.prisma.modifier.findMany({
      where: { status: { in: statuses } },
      include: MODIFIER_INCLUDE,
      orderBy: [{ sort_number: "asc" }, { created_at: "asc" }],
    });
  }

  async find_by_id(id: string): Promise<ModifierWithRelations | null> {
    return this.prisma.modifier.findUnique({
      where: { id },
      include: MODIFIER_INCLUDE,
    });
  }

  async create(
    data: Prisma.ModifierCreateInput,
  ): Promise<ModifierWithRelations> {
    return this.prisma.modifier.create({ data, include: MODIFIER_INCLUDE });
  }

  async update(
    id: string,
    data: Prisma.ModifierUpdateInput,
    translations?: { language: Language; name: string }[],
  ): Promise<ModifierWithRelations> {
    return this.prisma.$transaction(async (transaction) => {
      if (translations) {
        await transaction.modifierTranslation.deleteMany({
          where: { modifier_id: id },
        });
        await transaction.modifierTranslation.createMany({
          data: translations.map((translation) => ({
            id: nanoid(),
            modifier_id: id,
            language: translation.language,
            name: translation.name,
          })),
        });
      }

      return transaction.modifier.update({
        where: { id },
        data,
        include: MODIFIER_INCLUDE,
      });
    });
  }

  async delete(id: string): Promise<void> {
    await this.prisma.modifier.delete({ where: { id } });
  }

  /** Сколько товаров используют модификатор — от этого зависит, можно ли удалять. */
  async count_product_links(modifier_id: string): Promise<number> {
    return this.prisma.productModifier.count({ where: { modifier_id } });
  }

  // --- опции ---

  async find_option(id: string) {
    return this.prisma.modifierOption.findUnique({ where: { id } });
  }

  async count_default_chosen(
    modifier_id: string,
    except_option_id?: string,
  ): Promise<number> {
    return this.prisma.modifierOption.count({
      where: {
        modifier_id,
        is_default_chosen: true,
        ...(except_option_id ? { id: { not: except_option_id } } : {}),
      },
    });
  }

  async create_option(
    modifier_id: string,
    data: Omit<Prisma.ModifierOptionCreateManyInput, "id" | "modifier_id">,
  ) {
    return this.prisma.modifierOption.create({
      data: { ...data, id: nanoid(), modifier_id },
    });
  }

  async update_option(id: string, data: Prisma.ModifierOptionUpdateInput) {
    return this.prisma.modifierOption.update({ where: { id }, data });
  }

  async delete_option(id: string): Promise<void> {
    await this.prisma.modifierOption.delete({ where: { id } });
  }

  // --- связь с товаром ---

  async find_product_modifiers(product_id: string) {
    return this.prisma.productModifier.findMany({
      where: { product_id },
      include: { modifier: { include: MODIFIER_INCLUDE } },
      orderBy: { sort_number: "asc" },
    });
  }

  async set_product_modifiers(
    product_id: string,
    items: { modifier_id: string; sort_number?: number }[],
  ): Promise<void> {
    await this.prisma.$transaction(async (transaction) => {
      await transaction.productModifier.deleteMany({ where: { product_id } });

      if (items.length > 0) {
        await transaction.productModifier.createMany({
          data: items.map((item) => ({
            product_id,
            modifier_id: item.modifier_id,
            sort_number: item.sort_number ?? 0,
          })),
        });
      }
    });
  }

  async count_existing_modifiers(ids: string[]): Promise<number> {
    return this.prisma.modifier.count({ where: { id: { in: ids } } });
  }
}
