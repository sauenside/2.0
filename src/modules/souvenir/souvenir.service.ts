import { CACHE_MANAGER } from "@nestjs/cache-manager";
import { Inject, Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { OnEvent } from "@nestjs/event-emitter";
import type { Cache } from "cache-manager";
import {
  ADMIN_STATUSES,
  CATALOG_CHANGED_EVENT,
  PUBLIC_STATUSES,
} from "@/shared/common/constants";
import { PictureService } from "@/modules/picture/picture.service";
import {
  build_souvenir_tree,
  SouvenirCategoryNode,
} from "./souvenir.mapper";
import { SouvenirRepository } from "./souvenir.repository";

const PUBLIC_CACHE_KEY = "souvenir:public";

/**
 * Кэш — ускорение, а не зависимость. Если Redis лёг или тормозит, витрина
 * обязана ответить из базы, а не висеть: недоступный Redis заставляет клиент
 * бесконечно переподключаться, и запрос не завершается никогда.
 *
 * Порог низкий намеренно: живой Redis отвечает за единицы миллисекунд,
 * а сборка дерева из базы занимает около секунды. Кэш, который думает
 * дольше 200 мс, уже не ускоряет — дешевле сходить в базу.
 */
const CACHE_OPERATION_TIMEOUT = 200;

@Injectable()
export class SouvenirService {
  private readonly logger = new Logger(SouvenirService.name);

  constructor(
    private readonly souvenir_repository: SouvenirRepository,
    private readonly config: ConfigService,
    private readonly picture_service: PictureService,
    @Inject(CACHE_MANAGER) private readonly cache: Cache,
  ) {}

  /**
   * Единственное кэшируемое место в проекте. Витрину читают все клиенты,
   * а меняется она редко.
   */
  async find_public_tree(): Promise<SouvenirCategoryNode[]> {
    const cached = await this.safe_cache(
      () => this.cache.get<SouvenirCategoryNode[]>(PUBLIC_CACHE_KEY),
      "чтение",
    );

    if (cached) {
      return cached;
    }

    const tree = await this.build(PUBLIC_STATUSES);
    const ttl = Number(this.config.getOrThrow<string>("CACHE_TTL")) * 1000;

    await this.safe_cache(
      () => this.cache.set(PUBLIC_CACHE_KEY, tree, ttl),
      "запись",
    );

    return tree;
  }

  /**
   * Админское дерево не кэшируем: админ правит каталог и должен сразу
   * видеть результат, иначе витрина 30 секунд врёт ему в лицо.
   */
  async find_admin_tree(): Promise<SouvenirCategoryNode[]> {
    return this.build(ADMIN_STATUSES);
  }

  /**
   * Срабатывает на любую правку каталога — см. CATALOG_CHANGED_EVENT.
   * Без этого витрина показывала бы старое до истечения TTL.
   */
  @OnEvent(CATALOG_CHANGED_EVENT)
  async handle_catalog_changed(): Promise<void> {
    await this.safe_cache(() => this.cache.del(PUBLIC_CACHE_KEY), "сброс");
  }

  /**
   * Любая операция с кэшем ограничена по времени и не может уронить запрос.
   * Недоступный Redis означает «работаем без кэша», а не «витрина легла».
   */
  private async safe_cache<T>(
    operation: () => Promise<T>,
    action: string,
  ): Promise<T | null> {
    try {
      return await Promise.race([
        operation(),
        new Promise<null>((resolve) =>
          setTimeout(() => resolve(null), CACHE_OPERATION_TIMEOUT),
        ),
      ]);
    } catch (error) {
      this.logger.warn(
        `кэш недоступен (${action}): ${(error as Error).message}`,
      );
      return null;
    }
  }

  private async build(statuses: typeof PUBLIC_STATUSES) {
    const [categories, products] = await Promise.all([
      this.souvenir_repository.find_categories(statuses),
      this.souvenir_repository.find_products(statuses),
    ]);

    return build_souvenir_tree(
      categories,
      products,
      this.picture_service,
      statuses,
    );
  }
}
