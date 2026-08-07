import { BadRequestException } from "@nestjs/common";
import { MediaType } from "@/shared/database/prisma";

/**
 * Выбранный media_type обязан иметь заполненное поле.
 *
 * Дублирует CHECK из базы (category_media_check, product_media_check), но даёт
 * понятный 400 вместо ошибки Postgres. Второе поле очищать не требуется —
 * переключение PICTURE <-> EMOJI не должно терять ссылку на картинку.
 */
export function assert_media_valid(
  media_type: MediaType,
  picture?: string | null,
  emoji?: string | null,
): void {
  if (media_type === MediaType.PICTURE && !picture) {
    throw new BadRequestException("для media_type=PICTURE нужен picture");
  }

  if (media_type === MediaType.EMOJI && !emoji) {
    throw new BadRequestException("для media_type=EMOJI нужен emoji");
  }
}
