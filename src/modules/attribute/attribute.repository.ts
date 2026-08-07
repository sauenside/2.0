import { Injectable } from "@nestjs/common";
import { nanoid } from "nanoid";
import {
  Attribute,
  AttributeOption,
  AttributeOptionTranslation,
  AttributeRole,
  AttributeTranslation,
  Language,
  Prisma,
  PrismaService,
  Status,
} from "@/shared/database/prisma";

export type OptionWithTranslations = AttributeOption & {
  translations: AttributeOptionTranslation[];
};

export type AttributeWithRelations = Attribute & {
  translations: AttributeTranslation[];
  options: OptionWithTranslations[];
};

type TranslationInput = { language: Language; name: string };

@Injectable()
export class AttributeRepository {
  constructor(private readonly prisma: PrismaService) {}

  async find_many(statuses: Status[]): Promise<AttributeWithRelations[]> {
    return this.prisma.attribute.findMany({
      where: { status: { in: statuses } },
      include: {
        translations: true,
        options: {
          include: { translations: true },
          orderBy: [{ sort_number: "asc" }, { created_at: "asc" }],
        },
      },
      orderBy: { created_at: "asc" },
    });
  }

  async find_by_id(id: string): Promise<AttributeWithRelations | null> {
    return this.prisma.attribute.findUnique({
      where: { id },
      include: {
        translations: true,
        options: {
          include: { translations: true },
          orderBy: [{ sort_number: "asc" }, { created_at: "asc" }],
        },
      },
    });
  }

  async find_by_ids(ids: string[]): Promise<AttributeWithRelations[]> {
    if (ids.length === 0) {
      return [];
    }
    return this.prisma.attribute.findMany({
      where: { id: { in: ids } },
      include: {
        translations: true,
        options: { include: { translations: true } },
      },
    });
  }

  async create(
    data: Prisma.AttributeCreateInput,
  ): Promise<AttributeWithRelations> {
    return this.prisma.attribute.create({
      data,
      include: {
        translations: true,
        options: { include: { translations: true } },
      },
    });
  }

  async update(
    id: string,
    data: Prisma.AttributeUpdateInput,
    translations?: TranslationInput[],
  ): Promise<AttributeWithRelations> {
    return this.prisma.$transaction(async (transaction) => {
      if (translations) {
        await transaction.attributeTranslation.deleteMany({
          where: { attribute_id: id },
        });
        await transaction.attributeTranslation.createMany({
          data: translations.map((translation) => ({
            id: nanoid(),
            attribute_id: id,
            language: translation.language,
            name: translation.name,
          })),
        });
      }

      return transaction.attribute.update({
        where: { id },
        data,
        include: {
          translations: true,
          options: {
            include: { translations: true },
            orderBy: [{ sort_number: "asc" }, { created_at: "asc" }],
          },
        },
      });
    });
  }

  async delete(id: string): Promise<void> {
    await this.prisma.attribute.delete({ where: { id } });
  }

  /**
   * Сколько значений ссылается на атрибут. Пока их больше нуля, база не даст
   * ни сменить value_type (композитный FK), ни удалить атрибут.
   */
  async count_values(attribute_id: string): Promise<number> {
    const [product_values, variant_values] = await Promise.all([
      this.prisma.productAttributeValue.count({ where: { attribute_id } }),
      this.prisma.productVariantAttributeValue.count({
        where: { attribute_id },
      }),
    ]);
    return product_values + variant_values;
  }

  async count_usages(attribute_id: string): Promise<number> {
    const [values, product_links, category_links] = await Promise.all([
      this.count_values(attribute_id),
      this.prisma.productAttribute.count({ where: { attribute_id } }),
      this.prisma.categoryAttribute.count({ where: { attribute_id } }),
    ]);
    return values + product_links + category_links;
  }

  // --- опции ---

  async find_option(id: string): Promise<OptionWithTranslations | null> {
    return this.prisma.attributeOption.findUnique({
      where: { id },
      include: { translations: true },
    });
  }

  async create_option(
    attribute_id: string,
    sort_number: number | undefined,
    translations: TranslationInput[],
  ): Promise<OptionWithTranslations> {
    return this.prisma.attributeOption.create({
      data: {
        id: nanoid(),
        attribute: { connect: { id: attribute_id } },
        sort_number,
        translations: {
          create: translations.map((translation) => ({
            id: nanoid(),
            language: translation.language,
            name: translation.name,
          })),
        },
      },
      include: { translations: true },
    });
  }

  async update_option(
    id: string,
    sort_number: number | undefined,
    translations?: TranslationInput[],
  ): Promise<OptionWithTranslations> {
    return this.prisma.$transaction(async (transaction) => {
      if (translations) {
        await transaction.attributeOptionTranslation.deleteMany({
          where: { option_id: id },
        });
        await transaction.attributeOptionTranslation.createMany({
          data: translations.map((translation) => ({
            id: nanoid(),
            option_id: id,
            language: translation.language,
            name: translation.name,
          })),
        });
      }

      return transaction.attributeOption.update({
        where: { id },
        data: { sort_number },
        include: { translations: true },
      });
    });
  }

  async delete_option(id: string): Promise<void> {
    await this.prisma.attributeOption.delete({ where: { id } });
  }

  async count_option_usages(option_id: string): Promise<number> {
    const [product_values, variant_values] = await Promise.all([
      this.prisma.productAttributeValue.count({ where: { option_id } }),
      this.prisma.productVariantAttributeValue.count({ where: { option_id } }),
    ]);
    return product_values + variant_values;
  }

  // --- связь с категорией ---

  async find_category_attributes(category_id: string) {
    return this.prisma.categoryAttribute.findMany({
      where: { category_id },
      include: {
        attribute: {
          include: {
            translations: true,
            options: {
              include: { translations: true },
              orderBy: [{ sort_number: "asc" }, { created_at: "asc" }],
            },
          },
        },
      },
      orderBy: { sort_number: "asc" },
    });
  }

  async set_category_attributes(
    category_id: string,
    items: { attribute_id: string; role: AttributeRole; sort_number?: number }[],
  ): Promise<void> {
    await this.prisma.$transaction(async (transaction) => {
      await transaction.categoryAttribute.deleteMany({
        where: { category_id },
      });

      if (items.length > 0) {
        await transaction.categoryAttribute.createMany({
          data: items.map((item) => ({
            category_id,
            attribute_id: item.attribute_id,
            role: item.role,
            sort_number: item.sort_number ?? 0,
          })),
        });
      }
    });
  }

  /**
   * Лёгкий список объявлений атрибутов категории (без переводов/опций) —
   * для наследования в товар при создании.
   */
  async find_category_attribute_links(
    category_id: string,
  ): Promise<{ attribute_id: string; role: AttributeRole; sort_number: number }[]> {
    return this.prisma.categoryAttribute.findMany({
      where: { category_id },
      select: { attribute_id: true, role: true, sort_number: true },
      orderBy: { sort_number: "asc" },
    });
  }

  async count_existing_attributes(ids: string[]): Promise<number> {
    return this.prisma.attribute.count({ where: { id: { in: ids } } });
  }
}
