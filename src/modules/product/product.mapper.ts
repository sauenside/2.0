import { AttributeRole, Status } from "@/shared/database/prisma";
import type { PictureUrlBuilder } from "@/modules/picture/picture.types";
import { to_composite_view } from "@/modules/composite/composite.mapper";
import { to_modifier_view } from "@/modules/modifier/modifier.mapper";
import { to_note_view } from "@/modules/note/note.mapper";
import { to_promotion_view } from "@/modules/promotion/promotion.mapper";
import { apply_promotion } from "@/modules/promotion/promotion.pricing";
import type { PromotionWithTranslations } from "@/modules/promotion/promotion.repository";
import { ProductWithRelations } from "./product.repository";
import { VariantWithRelations } from "./variant/variant.repository";

type AnyAttributeValue = {
  attribute_id: string;
  value_type: string;
  option_id: string | null;
  number_value: unknown;
  translations: { language: string; text: string }[];
};

function to_value_view(value: AnyAttributeValue) {
  return {
    attribute_id: value.attribute_id,
    value_type: value.value_type,
    option_id: value.option_id,
    // Decimal из Prisma не сериализуется в число сам по себе.
    number_value:
      value.number_value === null ? null : Number(value.number_value),
    translations: value.translations.map((translation) => ({
      language: translation.language,
      text: translation.text,
    })),
  };
}

/**
 * Акция варианта и акция товара взаимоисключающие (см. PromotionService),
 * поэтому источник скидки всегда ровно один — берём тот, что есть.
 */
export function to_variant_view(
  variant: VariantWithRelations,
  pictures: PictureUrlBuilder,
  product_promotion?: PromotionWithTranslations | null,
) {
  const own_promotion = variant.variant_promotions[0]?.promotion ?? null;
  const promotion = own_promotion ?? product_promotion ?? null;
  const price = Number(variant.price);

  return {
    id: variant.id,
    price,
    final_price: apply_promotion(price, promotion),
    promotion: promotion ? to_promotion_view(promotion) : null,
    status: variant.status,
    picture: pictures.to_picture(variant.picture),
    gallery: pictures.to_gallery(variant.gallery),
    wait: variant.wait,
    sort_number: variant.sort_number,
    is_default: variant.is_default,
    translations: variant.translations.map((translation) => ({
      language: translation.language,
      name: translation.name,
    })),
    attribute_values: variant.attribute_values.map(to_value_view),
  };
}

export function to_product_view(
  product: ProductWithRelations,
  pictures: PictureUrlBuilder,
  visible_statuses?: Status[],
) {
  const variants = visible_statuses
    ? product.variants.filter((variant) =>
        visible_statuses.includes(variant.status),
      )
    : product.variants;

  const modifier_links = visible_statuses
    ? product.product_modifiers.filter((link) =>
        visible_statuses.includes(link.modifier.status),
      )
    : product.product_modifiers;

  const composite_links = visible_statuses
    ? product.product_composites.filter((link) =>
        visible_statuses.includes(link.composite.status),
      )
    : product.product_composites;

  const note_links = visible_statuses
    ? product.product_notes.filter((link) =>
        visible_statuses.includes(link.note.status),
      )
    : product.product_notes;

  const product_promotion = product.product_promotions[0]?.promotion ?? null;

  return {
    id: product.id,
    category_id: product.category_id,
    status: product.status,
    media_type: product.media_type,
    picture: pictures.to_picture(product.picture),
    emoji: product.emoji,
    gallery: pictures.to_gallery(product.gallery),
    sort_number: product.sort_number,
    available_from: product.available_from,
    available_to: product.available_to,
    translations: product.translations.map((translation) => ({
      language: translation.language,
      name: translation.name,
      description: translation.description,
    })),
    attributes: product.attributes.map((attribute) => ({
      attribute_id: attribute.attribute_id,
      role: attribute.role,
      sort_number: attribute.sort_number,
    })),
    // Оси выбора (role=AXIS) со всеми опциями — фронт рисует переключатели
    // и видит «дыры» (комбинации без варианта).
    axes: product.attributes
      .filter((link) => link.role === AttributeRole.AXIS)
      .map((link) => ({
        attribute_id: link.attribute_id,
        translations: link.attribute.translations.map((translation) => ({
          language: translation.language,
          name: translation.name,
        })),
        options: link.attribute.options.map((option) => ({
          id: option.id,
          translations: option.translations.map((translation) => ({
            language: translation.language,
            name: translation.name,
          })),
        })),
      })),
    attribute_values: product.attribute_values.map(to_value_view),
    variants: variants.map((variant) =>
      to_variant_view(variant, pictures, product_promotion),
    ),
    promotion: product_promotion ? to_promotion_view(product_promotion) : null,
    modifiers: modifier_links.map((link) => to_modifier_view(link.modifier)),
    composites: composite_links.map((link) => to_composite_view(link.composite)),
    notes: note_links.map((link) => to_note_view(link.note)),
    recommendations: product.recommendations.map(
      (recommendation) => recommendation.recommended_product_id,
    ),
  };
}
