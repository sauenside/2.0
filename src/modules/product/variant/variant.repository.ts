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

const VARIANT_INCLUDE = {
  translations: true,
  attribute_values: { include: { translations: true } },
  // Нужны, чтобы вариант всегда отдавался с итоговой ценой —
  // и в карточке товара, и в собственных ответах CRUD.
  variant_promotions: {
    include: { promotion: { include: { translations: true } } },
  },
} satisfies Prisma.ProductVariantInclude;

export type VariantWithRelations = Prisma.ProductVariantGetPayload<{
  include: typeof VARIANT_INCLUDE;
}>;

export type VariantAttributeValueInput = {
  id: string;
  attribute_id: string;
  value_type: AttributeValueType;
  option_id: string | null;
  number_value: number | null;
  translations: { id: string; language: Language; text: string }[];
};

@Injectable()
export class VariantRepository {
  constructor(private readonly prisma: PrismaService) {}

  async find_by_id(id: string): Promise<VariantWithRelations | null> {
    return this.prisma.productVariant.findUnique({
      where: { id },
      include: VARIANT_INCLUDE,
    });
  }

  async count_by_product(product_id: string): Promise<number> {
    return this.prisma.productVariant.count({ where: { product_id } });
  }

  async product_exists(product_id: string): Promise<boolean> {
    const count = await this.prisma.product.count({ where: { id: product_id } });
    return count > 0;
  }

  /**
   * Создание с учётом единственного дефолта: если новый вариант дефолтный,
   * флаг снимается со всех остальных в той же транзакции. В базе сверху стоит
   * partial unique — он не даст двум дефолтам появиться даже при гонке.
   */
  async create(
    product_id: string,
    data: Omit<Prisma.ProductVariantCreateManyInput, "id" | "product_id">,
    translations: { language: Language; name: string }[],
    attribute_values: VariantAttributeValueInput[],
    make_default: boolean,
  ): Promise<VariantWithRelations> {
    return this.prisma.$transaction(async (transaction) => {
      if (make_default) {
        await transaction.productVariant.updateMany({
          where: { product_id, is_default: true },
          data: { is_default: false },
        });
      }

      const variant = await transaction.productVariant.create({
        data: {
          ...data,
          id: nanoid(),
          product_id,
          is_default: make_default,
          translations: {
            create: translations.map((translation) => ({
              id: nanoid(),
              language: translation.language,
              name: translation.name,
            })),
          },
        },
      });

      for (const value of attribute_values) {
        await transaction.productVariantAttributeValue.create({
          data: {
            id: value.id,
            variant_id: variant.id,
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

      return transaction.productVariant.findUniqueOrThrow({
        where: { id: variant.id },
        include: VARIANT_INCLUDE,
      });
    });
  }

  async update(
    id: string,
    product_id: string,
    data: Prisma.ProductVariantUpdateInput,
    translations: { language: Language; name: string }[] | undefined,
    attribute_values: VariantAttributeValueInput[] | undefined,
    make_default: boolean,
  ): Promise<VariantWithRelations> {
    return this.prisma.$transaction(async (transaction) => {
      if (make_default) {
        await transaction.productVariant.updateMany({
          where: { product_id, is_default: true, id: { not: id } },
          data: { is_default: false },
        });
      }

      if (translations) {
        await transaction.productVariantTranslation.deleteMany({
          where: { variant_id: id },
        });
        await transaction.productVariantTranslation.createMany({
          data: translations.map((translation) => ({
            id: nanoid(),
            variant_id: id,
            language: translation.language,
            name: translation.name,
          })),
        });
      }

      if (attribute_values) {
        await transaction.productVariantAttributeValue.deleteMany({
          where: { variant_id: id },
        });
        for (const value of attribute_values) {
          await transaction.productVariantAttributeValue.create({
            data: {
              id: value.id,
              variant_id: id,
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

      await transaction.productVariant.update({ where: { id }, data });

      return transaction.productVariant.findUniqueOrThrow({
        where: { id },
        include: VARIANT_INCLUDE,
      });
    });
  }

  async delete(id: string): Promise<void> {
    await this.prisma.productVariant.delete({ where: { id } });
  }

  /** AXIS-атрибуты товара с их опциями — для валидации осей генерации. */
  async find_product_axes(
    product_id: string,
  ): Promise<{ attribute_id: string; option_ids: string[] }[]> {
    const rows = await this.prisma.productAttribute.findMany({
      where: { product_id, role: AttributeRole.AXIS },
      include: { attribute: { include: { options: { select: { id: true } } } } },
    });
    return rows.map((row) => ({
      attribute_id: row.attribute_id,
      option_ids: row.attribute.options.map((option) => option.id),
    }));
  }

  /** Осевые значения всех вариантов товара — для отсева существующих комбинаций. */
  async find_variant_option_values(
    product_id: string,
  ): Promise<
    { variant_id: string; attribute_id: string; option_id: string | null }[]
  > {
    return this.prisma.productVariantAttributeValue.findMany({
      where: { variant: { product_id } },
      select: { variant_id: true, attribute_id: true, option_id: true },
    });
  }

  /** Массовое создание вариантов по комбинациям осей в одной транзакции. */
  async generate(
    product_id: string,
    combos: { attribute_id: string; option_id: string }[][],
    price: Prisma.Decimal,
    status: Status | undefined,
    first_is_default: boolean,
  ): Promise<number> {
    if (combos.length === 0) {
      return 0;
    }

    await this.prisma.$transaction(async (transaction) => {
      for (let index = 0; index < combos.length; index++) {
        await transaction.productVariant.create({
          data: {
            id: nanoid(),
            product_id,
            price,
            status,
            gallery: [],
            is_default: first_is_default && index === 0,
            attribute_values: {
              create: combos[index].map((value) => ({
                id: nanoid(),
                attribute_id: value.attribute_id,
                value_type: AttributeValueType.OPTION,
                option_id: value.option_id,
              })),
            },
          },
        });
      }
    });

    return combos.length;
  }

  /** После удаления дефолтного варианта дефолт передаётся первому оставшемуся. */
  async ensure_default(product_id: string): Promise<void> {
    const has_default = await this.prisma.productVariant.count({
      where: { product_id, is_default: true },
    });

    if (has_default > 0) {
      return;
    }

    const first = await this.prisma.productVariant.findFirst({
      where: { product_id },
      orderBy: [{ sort_number: "asc" }, { created_at: "asc" }],
    });

    if (first) {
      await this.prisma.productVariant.update({
        where: { id: first.id },
        data: { is_default: true },
      });
    }
  }
}
