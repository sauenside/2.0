import type {
  PictureUrlBuilder,
  PictureView,
} from "@/modules/picture/picture.types";
import { CategoryWithTranslations } from "./category.repository";

export type CategoryNode = {
  id: string;
  parent_id: string | null;
  status: string;
  media_type: string;
  picture: PictureView | null;
  emoji: string | null;
  sort_number: number;
  translations: { language: string; name: string }[];
  children: CategoryNode[];
};

function to_node(
  category: CategoryWithTranslations,
  pictures: PictureUrlBuilder,
): CategoryNode {
  return {
    id: category.id,
    parent_id: category.parent_id,
    status: category.status,
    media_type: category.media_type,
    picture: pictures.to_picture(category.picture),
    emoji: category.emoji,
    sort_number: category.sort_number,
    translations: category.translations.map((translation) => ({
      language: translation.language,
      name: translation.name,
    })),
    children: [],
  };
}

/**
 * Собирает дерево из плоского списка одним проходом.
 *
 * Корни — категории, чей parent_id отсутствует в выборке. Это важно: если
 * родитель отфильтрован по статусу (клиент не видит INACTIVE), его дети
 * всплывают как корни, а не теряются.
 */
export function build_tree(
  categories: CategoryWithTranslations[],
  pictures: PictureUrlBuilder,
): CategoryNode[] {
  const nodes = new Map<string, CategoryNode>();

  for (const category of categories) {
    nodes.set(category.id, to_node(category, pictures));
  }

  const roots: CategoryNode[] = [];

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

export function to_flat_node(
  category: CategoryWithTranslations,
  pictures: PictureUrlBuilder,
): CategoryNode {
  return to_node(category, pictures);
}
