import { Review } from "@/shared/database/prisma";

/**
 * Публично телефон не показываем — это личные данные автора, нужные только
 * админке для связи. Статус оставляем: он же возвращается автору сразу после
 * отправки, чтобы показать «на модерации».
 */
export function to_review_public_view(review: Review) {
  return {
    id: review.id,
    name: review.name,
    type: review.type,
    message: review.message,
    rating: review.rating,
    status: review.status,
    created_at: review.created_at,
  };
}

export function to_review_admin_view(review: Review) {
  return {
    id: review.id,
    name: review.name,
    phone_number: review.phone_number,
    type: review.type,
    message: review.message,
    rating: review.rating,
    status: review.status,
    created_at: review.created_at,
    updated_at: review.updated_at,
  };
}
