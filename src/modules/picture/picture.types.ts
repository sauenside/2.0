/**
 * Готовые URL картинки по размерам. Клиенту не нужно знать про account hash
 * или имена вариантов Cloudflare — он получает ссылки как есть.
 */
export type PictureView = { thumbnail: string; full: string };

/**
 * Мапперы остаются чистыми функциями: построение URL приходит параметром,
 * а не через DI. Реализуется PictureService (у него есть конфиг CF).
 */
export interface PictureUrlBuilder {
  to_picture(id: string | null | undefined): PictureView | null;
  to_gallery(ids: string[] | null | undefined): PictureView[];
}
