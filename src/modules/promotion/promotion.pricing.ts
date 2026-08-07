import { PromotionType, Status } from "@/shared/database/prisma";

export type ApplicablePromotion = {
  id: string;
  type: PromotionType;
  value: unknown;
  status: Status;
  starts_at: Date;
  ends_at: Date | null;
};

/**
 * Акция участвует в цене, только если она включена и период идёт прямо сейчас.
 * UNAVAILABLE для акции означает «приостановлена» — скидку она не даёт.
 */
export function is_promotion_active(
  promotion: ApplicablePromotion,
  now: Date = new Date(),
): boolean {
  if (promotion.status !== Status.ACTIVE) {
    return false;
  }

  if (promotion.starts_at > now) {
    return false;
  }

  return promotion.ends_at === null || promotion.ends_at > now;
}

/**
 * Итоговая цена со скидкой. Ниже нуля не опускается: FIXED-акция крупнее
 * цены сделала бы товар с отрицательной стоимостью.
 */
export function apply_promotion(
  price: number,
  promotion: ApplicablePromotion | null,
  now: Date = new Date(),
): number {
  if (!promotion || !is_promotion_active(promotion, now)) {
    return round_money(price);
  }

  const value = Number(promotion.value);

  const discounted =
    promotion.type === PromotionType.PERCENTAGE
      ? (price * (100 - value)) / 100
      : price - value;

  return round_money(Math.max(0, discounted));
}

function round_money(value: number): number {
  return Math.round(value * 100) / 100;
}
