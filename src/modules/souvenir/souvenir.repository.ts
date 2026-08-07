import { Injectable } from "@nestjs/common";
import { Prisma, PrismaService, Status } from "@/shared/database/prisma";

/**
 * Витрине нужна только плитка, поэтому тянем минимум: структуру категорий,
 * названия товаров, цену варианта по умолчанию, акцию и метки.
 * Атрибуты, модификаторы и состав в дерево не идут — они на странице товара.
 */
const CATEGORY_SELECT = {
  id: true,
  parent_id: true,
  status: true,
  media_type: true,
  picture: true,
  emoji: true,
  sort_number: true,
  translations: { select: { language: true, name: true } },
} satisfies Prisma.CategorySelect;

const PRODUCT_SELECT = {
  id: true,
  category_id: true,
  status: true,
  media_type: true,
  picture: true,
  emoji: true,
  sort_number: true,
  translations: { select: { language: true, name: true } },
  variants: {
    select: {
      id: true,
      price: true,
      status: true,
      is_default: true,
      sort_number: true,
      variant_promotions: { select: { promotion: true } },
    },
    orderBy: [{ sort_number: "asc" }, { created_at: "asc" }],
  },
  product_promotions: { select: { promotion: true } },
  product_notes: {
    select: {
      note: {
        select: {
          id: true,
          emoji: true,
          status: true,
          sort_number: true,
          translations: { select: { language: true, name: true } },
        },
      },
    },
    orderBy: { sort_number: "asc" },
  },
} satisfies Prisma.ProductSelect;

export type SouvenirCategory = Prisma.CategoryGetPayload<{
  select: typeof CATEGORY_SELECT;
}>;

export type SouvenirProduct = Prisma.ProductGetPayload<{
  select: typeof PRODUCT_SELECT;
}>;

@Injectable()
export class SouvenirRepository {
  constructor(private readonly prisma: PrismaService) {}

  async find_categories(statuses: Status[]): Promise<SouvenirCategory[]> {
    return this.prisma.category.findMany({
      where: { status: { in: statuses } },
      select: CATEGORY_SELECT,
      orderBy: [{ sort_number: "asc" }, { created_at: "asc" }],
    });
  }

  async find_products(statuses: Status[]): Promise<SouvenirProduct[]> {
    return this.prisma.product.findMany({
      where: { status: { in: statuses } },
      select: PRODUCT_SELECT,
      orderBy: [{ sort_number: "asc" }, { created_at: "asc" }],
    });
  }
}
