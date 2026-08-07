import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PictureUrlBuilder, PictureView } from "./picture.types";

const CF_API_BASE = "https://api.cloudflare.com/client/v4";
const DEFAULT_DELIVERY_BASE = "https://imagedelivery.net";
const DEFAULT_VARIANT_THUMBNAIL = "thumbnail";
const DEFAULT_VARIANT_FULL = "public";

type DirectUploadResult = {
  success: boolean;
  result?: { id: string; uploadURL: string };
  errors?: { message: string }[];
};

/**
 * Обёртка над Cloudflare Images. Делает три вещи: строит URL доставки на чтении,
 * выдаёт одноразовую ссылку прямой загрузки и удаляет картинки.
 *
 * Чтение (to_picture/to_gallery) не требует токена и никогда не падает —
 * иначе весь каталог отвечал бы 500, пока не настроен CF. Токен нужен только
 * для загрузки и удаления; без него загрузка вернёт понятную ошибку, а удаление
 * тихо пропустится (fire-and-forget).
 */
@Injectable()
export class PictureService implements PictureUrlBuilder {
  private readonly logger = new Logger(PictureService.name);

  constructor(private readonly config: ConfigService) {}

  // --- чтение: построение URL ---

  to_picture(id: string | null | undefined): PictureView | null {
    if (!id) {
      return null;
    }
    return {
      thumbnail: this.build_url(id, this.variant_thumbnail),
      full: this.build_url(id, this.variant_full),
    };
  }

  to_gallery(ids: string[] | null | undefined): PictureView[] {
    if (!ids || ids.length === 0) {
      return [];
    }
    // id в галерее по контракту непустые, но перестрахуемся фильтром.
    return ids
      .filter((id): id is string => Boolean(id))
      .map((id) => ({
        thumbnail: this.build_url(id, this.variant_thumbnail),
        full: this.build_url(id, this.variant_full),
      }));
  }

  private build_url(id: string, variant: string): string {
    return `${this.delivery_base}/${this.account_hash}/${id}/${variant}`;
  }

  private get delivery_base(): string {
    return (
      this.config.get<string>("CF_IMAGES_DELIVERY_BASE") ?? DEFAULT_DELIVERY_BASE
    );
  }

  private get account_hash(): string {
    return this.config.get<string>("CF_IMAGES_ACCOUNT_HASH") ?? "";
  }

  private get variant_thumbnail(): string {
    return (
      this.config.get<string>("CF_IMAGE_VARIANT_THUMBNAIL") ??
      DEFAULT_VARIANT_THUMBNAIL
    );
  }

  private get variant_full(): string {
    return this.config.get<string>("CF_IMAGE_VARIANT_FULL") ?? DEFAULT_VARIANT_FULL;
  }

  // --- запись: одноразовая ссылка прямой загрузки ---

  /**
   * Клиент получает { id, upload_url }, льёт файл прямо в Cloudflare, затем
   * присылает id при создании/правке сущности. Байты не идут через наш сервер.
   */
  async create_direct_upload(): Promise<{ id: string; upload_url: string }> {
    const account_id = this.require("CF_ACCOUNT_ID");
    const token = this.require("CF_IMAGES_API_TOKEN");

    const form = new FormData();
    // Публичное меню — подпись URL не нужна.
    form.append("requireSignedURLs", "false");

    let payload: DirectUploadResult;
    try {
      const response = await fetch(
        `${CF_API_BASE}/accounts/${account_id}/images/v2/direct_upload`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body: form,
        },
      );
      payload = (await response.json()) as DirectUploadResult;
    } catch (error) {
      this.logger.error(
        `cloudflare недоступен при создании ссылки загрузки: ${(error as Error).message}`,
      );
      throw new ServiceUnavailableException("не удалось создать ссылку загрузки");
    }

    if (!payload.success || !payload.result) {
      this.logger.error(
        `cloudflare отклонил создание ссылки: ${JSON.stringify(payload.errors ?? [])}`,
      );
      throw new ServiceUnavailableException("не удалось создать ссылку загрузки");
    }

    return { id: payload.result.id, upload_url: payload.result.uploadURL };
  }

  // --- удаление: fire-and-forget ---

  /** Удаляет одну картинку. Сбой не пробрасывается — только пишется в лог. */
  async delete(id: string): Promise<void> {
    if (!id) {
      return;
    }

    const account_id = this.config.get<string>("CF_ACCOUNT_ID");
    const token = this.config.get<string>("CF_IMAGES_API_TOKEN");
    if (!account_id || !token) {
      this.logger.warn(`cloudflare не настроен, пропуск удаления картинки ${id}`);
      return;
    }

    try {
      const response = await fetch(
        `${CF_API_BASE}/accounts/${account_id}/images/v1/${id}`,
        { method: "DELETE", headers: { Authorization: `Bearer ${token}` } },
      );
      if (!response.ok) {
        this.logger.warn(
          `cloudflare не удалил картинку ${id}: http ${response.status}`,
        );
      }
    } catch (error) {
      this.logger.warn(
        `ошибка удаления картинки ${id} из cloudflare: ${(error as Error).message}`,
      );
    }
  }

  /**
   * Удаляет из CF картинки, которые заменили при правке сущности:
   * старое одиночное фото, если пришло другое, и элементы старой галереи,
   * которых нет в новой. Поля, не пришедшие в запросе (undefined), не трогаются.
   */
  async delete_replaced(
    old_single: string | null | undefined,
    old_gallery: string[] | null | undefined,
    new_single: string | null | undefined,
    new_gallery: string[] | null | undefined,
  ): Promise<void> {
    const removed: (string | null | undefined)[] = [];

    if (new_single !== undefined && old_single && new_single !== old_single) {
      removed.push(old_single);
    }

    if (new_gallery !== undefined) {
      const kept = new Set(new_gallery ?? []);
      for (const id of old_gallery ?? []) {
        if (!kept.has(id)) {
          removed.push(id);
        }
      }
    }

    await this.delete_many(removed);
  }

  /** Удаляет пачку картинок параллельно, не роняя вызывающий запрос. */
  async delete_many(ids: (string | null | undefined)[]): Promise<void> {
    const unique = [...new Set(ids.filter((id): id is string => Boolean(id)))];
    if (unique.length === 0) {
      return;
    }
    await Promise.allSettled(unique.map((id) => this.delete(id)));
  }

  private require(key: string): string {
    const value = this.config.get<string>(key);
    if (!value) {
      this.logger.error(`cloudflare не настроен: отсутствует ${key}`);
      throw new ServiceUnavailableException("загрузка картинок не настроена");
    }
    return value;
  }
}
