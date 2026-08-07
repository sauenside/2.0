import { EventEmitter2 } from "@nestjs/event-emitter";
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { nanoid } from "nanoid";
import { Prisma, PromotionType } from "@/shared/database/prisma";
import {
  ADMIN_STATUSES,
  CATALOG_CHANGED_EVENT,
} from "@/shared/common/constants";
import { assert_unique_languages } from "@/shared/common/validators";
import { ProductService } from "@/modules/product/product.service";
import { to_promotion_view } from "./promotion.mapper";
import {
  PromotionRepository,
  PromotionWithTranslations,
} from "./promotion.repository";
import { CreatePromotionDto } from "./dto/create-promotion.dto";
import { SetPromotionDto } from "./dto/set-promotion.dto";
import { UpdatePromotionDto } from "./dto/update-promotion.dto";

@Injectable()
export class PromotionService {
  constructor(
    private readonly promotion_repository: PromotionRepository,
    private readonly product_service: ProductService,
    private readonly event_emitter: EventEmitter2,
  ) {}

  /** Витрина закэширована — после любой правки каталога её надо сбросить. */
  private notify_catalog_changed(): void {
    this.event_emitter.emit(CATALOG_CHANGED_EVENT);
  }


  async find_all() {
    const promotions = await this.promotion_repository.find_many(
      ADMIN_STATUSES,
    );
    return promotions.map(to_promotion_view);
  }

  async find_one(id: string) {
    return to_promotion_view(await this.get_existing(id));
  }

  async create(dto: CreatePromotionDto) {
    assert_unique_languages(dto.translations);

    const starts_at = new Date(dto.starts_at);
    const ends_at = dto.ends_at ? new Date(dto.ends_at) : null;

    this.assert_period_valid(starts_at, ends_at);
    this.assert_value_valid(dto.type, dto.value);

    const created = await this.promotion_repository.create({
      id: nanoid(),
      type: dto.type,
      value: new Prisma.Decimal(dto.value),
      status: dto.status,
      starts_at,
      ends_at,
      translations: {
        create: dto.translations.map((translation) => ({
          id: nanoid(),
          language: translation.language,
          name: translation.name,
        })),
      },
    });

    this.notify_catalog_changed();
    return to_promotion_view(created);
  }

  async update(id: string, dto: UpdatePromotionDto) {
    const existing = await this.get_existing(id);

    if (dto.translations) {
      assert_unique_languages(dto.translations);
    }

    const starts_at = dto.starts_at
      ? new Date(dto.starts_at)
      : existing.starts_at;
    const ends_at =
      dto.ends_at !== undefined
        ? dto.ends_at
          ? new Date(dto.ends_at)
          : null
        : existing.ends_at;

    this.assert_period_valid(starts_at, ends_at);
    this.assert_value_valid(
      dto.type ?? existing.type,
      dto.value ?? Number(existing.value),
    );

    const updated = await this.promotion_repository.update(
      id,
      {
        type: dto.type,
        value: dto.value !== undefined ? new Prisma.Decimal(dto.value) : undefined,
        status: dto.status,
        starts_at: dto.starts_at ? starts_at : undefined,
        ends_at: dto.ends_at !== undefined ? ends_at : undefined,
      },
      dto.translations,
    );

    this.notify_catalog_changed();
    return to_promotion_view(updated);
  }

  async remove(id: string): Promise<void> {
    await this.get_existing(id);

    const usages = await this.promotion_repository.count_usages(id);
    if (usages > 0) {
      throw new ConflictException(
        "нельзя удалить акцию: она привязана к товарам или вариантам",
      );
    }

    await this.promotion_repository.delete(id);
    this.notify_catalog_changed();
  }

  // --- привязка к товару ---

  async find_product_promotion(product_id: string) {
    await this.assert_product_exists(product_id);

    const link = await this.promotion_repository.find_product_promotion(
      product_id,
    );
    return link ? to_promotion_view(link.promotion) : null;
  }

  async set_product_promotion(product_id: string, dto: SetPromotionDto) {
    await this.assert_product_exists(product_id);
    await this.get_existing(dto.promotion_id);

    // Взаимоисключение: акции товара и его вариантов не сосуществуют.
    const variant_promotions =
      await this.promotion_repository.count_variant_promotions_of_product(
        product_id,
      );
    if (variant_promotions > 0) {
      throw new ConflictException(
        "у вариантов этого товара уже есть акция: сначала снимите её",
      );
    }

    await this.promotion_repository.set_product_promotion(
      product_id,
      dto.promotion_id,
    );

    this.notify_catalog_changed();
    return this.find_product_promotion(product_id);
  }

  async clear_product_promotion(product_id: string): Promise<void> {
    await this.assert_product_exists(product_id);
    await this.promotion_repository.clear_product_promotion(product_id);
    this.notify_catalog_changed();
  }

  // --- привязка к варианту ---

  async find_variant_promotion(product_id: string, variant_id: string) {
    await this.assert_variant_belongs(product_id, variant_id);

    const link = await this.promotion_repository.find_variant_promotion(
      variant_id,
    );
    return link ? to_promotion_view(link.promotion) : null;
  }

  async set_variant_promotion(
    product_id: string,
    variant_id: string,
    dto: SetPromotionDto,
  ) {
    await this.assert_variant_belongs(product_id, variant_id);
    await this.get_existing(dto.promotion_id);

    // Обратная сторона того же правила.
    const product_promotions =
      await this.promotion_repository.count_product_promotion_of_variant(
        variant_id,
      );
    if (product_promotions > 0) {
      throw new ConflictException(
        "у товара уже есть акция: сначала снимите её, чтобы вешать на вариант",
      );
    }

    await this.promotion_repository.set_variant_promotion(
      variant_id,
      dto.promotion_id,
    );

    this.notify_catalog_changed();
    return this.find_variant_promotion(product_id, variant_id);
  }

  async clear_variant_promotion(
    product_id: string,
    variant_id: string,
  ): Promise<void> {
    await this.assert_variant_belongs(product_id, variant_id);
    await this.promotion_repository.clear_variant_promotion(variant_id);
    this.notify_catalog_changed();
  }

  // --- вспомогательное ---

  private async get_existing(id: string): Promise<PromotionWithTranslations> {
    const promotion = await this.promotion_repository.find_by_id(id);
    if (!promotion) {
      throw new NotFoundException("акция не найдена");
    }
    return promotion;
  }

  /** Зеркалит promotion_period_check из базы. */
  private assert_period_valid(starts_at: Date, ends_at: Date | null): void {
    if (ends_at && ends_at <= starts_at) {
      throw new BadRequestException(
        "ends_at должен быть позже starts_at",
      );
    }
  }

  /** Зеркалит promotion_value_check из базы. */
  private assert_value_valid(type: PromotionType, value: number): void {
    if (value < 0) {
      throw new BadRequestException("значение не может быть отрицательным");
    }

    if (type === PromotionType.PERCENTAGE && value > 100) {
      throw new BadRequestException("процент скидки не может быть больше 100");
    }
  }

  private async assert_product_exists(product_id: string): Promise<void> {
    if (!(await this.product_service.exists(product_id))) {
      throw new NotFoundException("товар не найден");
    }
  }

  private async assert_variant_belongs(
    product_id: string,
    variant_id: string,
  ): Promise<void> {
    await this.assert_product_exists(product_id);

    if (!(await this.product_service.variant_belongs(product_id, variant_id))) {
      throw new NotFoundException("вариант не найден");
    }
  }
}
