import { Status } from "@/shared/database/prisma";
import type {
  PictureUrlBuilder,
  PictureView,
} from "@/modules/picture/picture.types";
import { apply_promotion } from "@/modules/promotion/promotion.pricing";
import { SouvenirCategory, SouvenirProduct } from "./souvenir.repository";

type Translation = { language: string; name: string };

export type SouvenirProductTile = {
  id: string;
  status: string;
  media_type: string;
  picture: PictureView | null;
  emoji: string | null;
  sort_number: number;
  translations: Translation[];
  price: number | null;
  final_price: number | null;
  notes: {
    id: string;
    emoji: string | null;
    translations: Translation[];
  }[];
};

export type SouvenirCategoryNode = {
  id: string;
  parent_id: string | null;
  status: string;
  media_type: string;
  picture: PictureView | null;
  emoji: string | null;
  sort_number: number;
  translations: Translation[];
  products: SouvenirProductTile[];
  children: SouvenirCategoryNode[];
};

/**
 * Цена плитки — цена варианта по умолчанию. Своей цены у товара нет.
 * Если дефолтного нет (не должно случаться, но данные бывают всякие),
 * берём первый видимый по порядку.
 */
function pick_variant(
  product: SouvenirProduct,
  visible_statuses?: Status[],
) {
  const variants = visible_statuses
    ? product.variants.filter((variant) =>
        visible_statuses.includes(variant.status),
      )
    : product.variants;

  return variants.find((variant) => variant.is_default) ?? variants[0] ?? null;
}

function to_tile(
  product: SouvenirProduct,
  pictures: PictureUrlBuilder,
  visible_statuses?: Status[],
): SouvenirProductTile {
  const variant = pick_variant(product, visible_statuses);

  // Акции товара и варианта взаимоисключающие — источник всегда один.
  const promotion =
    variant?.variant_promotions[0]?.promotion ??
    product.product_promotions[0]?.promotion ??
    null;

  const price = variant ? Number(variant.price) : null;

  const notes = (
    visible_statuses
      ? product.product_notes.filter((link) =>
          visible_statuses.includes(link.note.status),
        )
      : product.product_notes
  ).map((link) => ({
    id: link.note.id,
    emoji: link.note.emoji,
    translations: link.note.translations,
  }));

  return {
    id: product.id,
    status: product.status,
    media_type: product.media_type,
    picture: pictures.to_picture(product.picture),
    emoji: product.emoji,
    sort_number: product.sort_number,
    translations: product.translations,
    price,
    final_price: price === null ? null : apply_promotion(price, promotion),
    notes,
  };
}

/**
 * Собирает дерево одним проходом. Товары раскладываются по своим категориям;
 * товар, чья категория не попала в выборку, в витрину не идёт.
 *
 * Категории показываются все видимые, включая пустые — так структура меню
 * не прыгает, когда товар временно уходит.
 */
export function build_souvenir_tree(
  categories: SouvenirCategory[],
  products: SouvenirProduct[],
  pictures: PictureUrlBuilder,
  visible_statuses?: Status[],
): SouvenirCategoryNode[] {
  const nodes = new Map<string, SouvenirCategoryNode>();

  for (const category of categories) {
    nodes.set(category.id, {
      id: category.id,
      parent_id: category.parent_id,
      status: category.status,
      media_type: category.media_type,
      picture: pictures.to_picture(category.picture),
      emoji: category.emoji,
      sort_number: category.sort_number,
      translations: category.translations,
      products: [],
      children: [],
    });
  }

  for (const product of products) {
    nodes
      .get(product.category_id)
      ?.products.push(to_tile(product, pictures, visible_statuses));
  }

  const roots: SouvenirCategoryNode[] = [];

  for (const category of categories) {
    const node = nodes.get(category.id)!;
    const parent =
      category.parent_id !== null ? nodes.get(category.parent_id) : undefined;

    if (parent) {
      parent.children.push(node);
    } else {
      roots.push(node);
    }
  }

  return roots;
}
