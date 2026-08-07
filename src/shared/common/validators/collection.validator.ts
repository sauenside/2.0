import { BadRequestException } from "@nestjs/common";

/**
 * В списке идентификаторов не должно быть повторов.
 * Сообщение задаётся вызывающим — «атрибуты», «товары» и т.д.
 */
export function assert_no_duplicates(ids: string[], message: string): void {
  if (new Set(ids).size !== ids.length) {
    throw new BadRequestException(message);
  }
}
