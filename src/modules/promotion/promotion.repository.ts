import { Injectable } from "@nestjs/common";
import { nanoid } from "nanoid";
import { Language, Prisma, PrismaService, Status } from "@/shared/database/prisma";

const PROMOTION_INCLUDE = {
  translations: true,
} satisfies Prisma.PromotionInclude;

export type PromotionWithTranslations = Prisma.PromotionGetPayload<{
  include: typeof PROMOTION_INCLUDE;
}>;

@Injectable()
export class PromotionRepository {
  constructor(private readonly prisma: PrismaService) {}

  async find_many(statuses: Status[]): Promise<PromotionWithTranslations[]> {
    return this.prisma.promotion.findMany({
      where: { status: { in: statuses } },
      include: PROMOTION_INCLUDE,
      orderBy: { created_at: "asc" },
    });
  }

  async find_by_id(id: string): Promise<PromotionWithTranslations | null> {
    return this.prisma.promotion.findUnique({
      where: { id },
      include: PROMOTION_INCLUDE,
    });
  }

  async create(
    data: Prisma.PromotionCreateInput,
  ): Promise<PromotionWithTranslations> {
    return this.prisma.promotion.create({ data, include: PROMOTION_INCLUDE });
  }

  async update(
    id: string,
    data: Prisma.PromotionUpdateInput,
    translations?: { language: Language; name: string }[],
  ): Promise<PromotionWithTranslations> {
    return this.prisma.$transaction(async (transaction) => {
      if (translations) {
        await transaction.promotionTranslation.deleteMany({
          where: { promotion_id: id },
        });
        await transaction.promotionTranslation.createMany({
          data: translations.map((translation) => ({
            id: nanoid(),
            promotion_id: id,
            language: translation.language,
            name: translation.name,
          })),
        });
      }

      return transaction.promotion.update({
        where: { id },
        data,
        include: PROMOTION_INCLUDE,
      });
    });
  }

  async delete(id: string): Promise<void> {
    await this.prisma.promotion.delete({ where: { id } });
  }

  async count_usages(promotion_id: string): Promise<number> {
    const [products, variants] = await Promise.all([
      this.prisma.productPromotion.count({ where: { promotion_id } }),
      this.prisma.productVariantPromotion.count({ where: { promotion_id } }),
    ]);
    return products + variants;
  }

  // --- привязка к товару ---

  async find_product_promotion(product_id: string) {
    return this.prisma.productPromotion.findFirst({
      where: { product_id },
      include: { promotion: { include: PROMOTION_INCLUDE } },
    });
  }

  async set_product_promotion(
    product_id: string,
    promotion_id: string,
  ): Promise<void> {
    await this.prisma.$transaction(async (transaction) => {
      await transaction.productPromotion.deleteMany({ where: { product_id } });
      await transaction.productPromotion.create({
        data: { product_id, promotion_id },
      });
    });
  }

  async clear_product_promotion(product_id: string): Promise<void> {
    await this.prisma.productPromotion.deleteMany({ where: { product_id } });
  }

  /** Сколько вариантов товара уже несут акцию — для взаимоисключения. */
  async count_variant_promotions_of_product(
    product_id: string,
  ): Promise<number> {
    return this.prisma.productVariantPromotion.count({
      where: { variant: { product_id } },
    });
  }

  // --- привязка к варианту ---

  async find_variant_promotion(variant_id: string) {
    return this.prisma.productVariantPromotion.findFirst({
      where: { variant_id },
      include: { promotion: { include: PROMOTION_INCLUDE } },
    });
  }

  async set_variant_promotion(
    variant_id: string,
    promotion_id: string,
  ): Promise<void> {
    await this.prisma.$transaction(async (transaction) => {
      await transaction.productVariantPromotion.deleteMany({
        where: { variant_id },
      });
      await transaction.productVariantPromotion.create({
        data: { variant_id, promotion_id },
      });
    });
  }

  async clear_variant_promotion(variant_id: string): Promise<void> {
    await this.prisma.productVariantPromotion.deleteMany({
      where: { variant_id },
    });
  }

  async count_product_promotion_of_variant(
    variant_id: string,
  ): Promise<number> {
    const variant = await this.prisma.productVariant.findUnique({
      where: { id: variant_id },
      select: { product_id: true },
    });

    if (!variant) {
      return 0;
    }

    return this.prisma.productPromotion.count({
      where: { product_id: variant.product_id },
    });
  }
}
