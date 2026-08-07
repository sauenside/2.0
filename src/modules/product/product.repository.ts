import { Injectable } from "@nestjs/common";
import { nanoid } from "nanoid";
import {
  AttributeRole,
  AttributeValueType,
  Language,
  Prisma,
  PrismaService,
  Status,
} from "@/shared/database/prisma";

const PRODUCT_INCLUDE = {
  translations: true,
  // Тянем сам атрибут с опциями: из AXIS-атрибутов маппер собирает секцию axes
  // (оси выбора со всеми опциями), чтобы фронт нарисовал переключатели.
  attributes: {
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
  },
  attribute_values: { include: { translations: true } },
  variants: {
    include: {
      translations: true,
      attribute_values: { include: { translations: true } },
      variant_promotions: {
        include: { promotion: { include: { translations: true } } },
      },
    },
    orderBy: [{ sort_number: "asc" }, { created_at: "asc" }],
  },
  recommendations: true,
  product_promotions: {
    include: { promotion: { include: { translations: true } } },
  },
  product_composites: {
    include: { composite: { include: { translations: true } } },
    orderBy: { sort_number: "asc" },
  },
  product_notes: {
    include: { note: { include: { translations: true } } },
    orderBy: { sort_number: "asc" },
  },
  // Собственная связь Product — не залезание в чужой модуль.
  // У опции нет своего названия, поэтому тянем переводы её цели.
  product_modifiers: {
    include: {
      modifier: {
        include: {
          translations: true,
          options: {
            include: {
              product: { include: { translations: true } },
              variant: { include: { translations: true } },
              composite: { include: { translations: true } },
            },
            orderBy: [{ sort_number: "asc" }, { created_at: "asc" }],
          },
        },
      },
    },
    orderBy: { sort_number: "asc" },
  },
} satisfies Prisma.ProductInclude;

export type ProductWithRelations = Prisma.ProductGetPayload<{
  include: typeof PRODUCT_INCLUDE;
}>;

@Injectable()
export class ProductRepository {
  constructor(private readonly prisma: PrismaService) {}

  async find_many(statuses: Status[]): Promise<ProductWithRelations[]> {
    return this.prisma.product.findMany({
      where: { status: { in: statuses } },
      include: PRODUCT_INCLUDE,
      orderBy: [{ sort_number: "asc" }, { created_at: "asc" }],
    });
  }

  async find_by_id(
    id: string,
    statuses?: Status[],
  ): Promise<ProductWithRelations | null> {
    return this.prisma.product.findFirst({
      where: { id, ...(statuses ? { status: { in: statuses } } : {}) },
      include: PRODUCT_INCLUDE,
    });
  }

  async create(
    data: Prisma.ProductCreateInput,
  ): Promise<ProductWithRelations> {
    return this.prisma.product.create({ data, include: PRODUCT_INCLUDE });
  }

  /**
   * Переводы, объявления атрибутов и значения заменяются целиком, если
   * пришли в запросе: частичное слияние наборов давало бы неоднозначность.
   */
  async update(
    id: string,
    data: Prisma.ProductUpdateInput,
    replacements: {
      translations?: { language: Language; name: string; description?: string }[];
      attributes?: {
        attribute_id: string;
        role: AttributeRole;
        sort_number?: number;
      }[];
      attribute_values?: {
        id: string;
        attribute_id: string;
        value_type: AttributeValueType;
        option_id: string | null;
        number_value: number | null;
        translations: { id: string; language: Language; text: string }[];
      }[];
    },
  ): Promise<ProductWithRelations> {
    return this.prisma.$transaction(async (transaction) => {
      if (replacements.translations) {
        await transaction.productTranslation.deleteMany({
          where: { product_id: id },
        });
        await transaction.productTranslation.createMany({
          data: replacements.translations.map((translation) => ({
            id: nanoid(),
            product_id: id,
            language: translation.language,
            name: translation.name,
            description: translation.description,
          })),
        });
      }

      if (replacements.attribute_values) {
        await transaction.productAttributeValue.deleteMany({
          where: { product_id: id },
        });
        for (const value of replacements.attribute_values) {
          await transaction.productAttributeValue.create({
            data: {
              id: value.id,
              product_id: id,
              attribute_id: value.attribute_id,
              value_type: value.value_type,
              option_id: value.option_id,
              number_value: value.number_value,
              translations: {
                create: value.translations.map((translation) => ({
                  id: translation.id,
                  language: translation.language,
                  text: translation.text,
                })),
              },
            },
          });
        }
      }

      if (replacements.attributes) {
        await transaction.productAttribute.deleteMany({
          where: { product_id: id },
        });
        await transaction.productAttribute.createMany({
          data: replacements.attributes.map((attribute) => ({
            id: nanoid(),
            product_id: id,
            attribute_id: attribute.attribute_id,
            role: attribute.role,
            sort_number: attribute.sort_number ?? 0,
          })),
        });
      }

      return transaction.product.update({
        where: { id },
        data,
        include: PRODUCT_INCLUDE,
      });
    });
  }

  async delete(id: string): Promise<void> {
    await this.prisma.product.delete({ where: { id } });
  }

  async exists(id: string): Promise<boolean> {
    const count = await this.prisma.product.count({ where: { id } });
    return count > 0;
  }

  async variant_exists(variant_id: string): Promise<boolean> {
    const count = await this.prisma.productVariant.count({
      where: { id: variant_id },
    });
    return count > 0;
  }

  /** Вариант существует И принадлежит именно этому товару. */
  async variant_belongs(
    product_id: string,
    variant_id: string,
  ): Promise<boolean> {
    const count = await this.prisma.productVariant.count({
      where: { id: variant_id, product_id },
    });
    return count > 0;
  }

  async count_existing_products(ids: string[]): Promise<number> {
    return this.prisma.product.count({ where: { id: { in: ids } } });
  }

  async set_recommendations(
    product_id: string,
    recommended_ids: string[],
  ): Promise<void> {
    await this.prisma.$transaction(async (transaction) => {
      await transaction.productRecommendation.deleteMany({
        where: { product_id },
      });

      if (recommended_ids.length > 0) {
        await transaction.productRecommendation.createMany({
          data: recommended_ids.map((recommended_product_id) => ({
            product_id,
            recommended_product_id,
          })),
        });
      }
    });
  }
}
