import { EventEmitter2 } from "@nestjs/event-emitter";
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { nanoid } from "nanoid";
import { MediaType, Prisma } from "@/shared/database/prisma";
import {
  ADMIN_STATUSES,
  CATALOG_CHANGED_EVENT,
  PUBLIC_STATUSES,
} from "@/shared/common/constants";
import {
  assert_media_valid,
  assert_no_duplicates,
  assert_unique_languages,
} from "@/shared/common/validators";
import { CategoryService } from "@/modules/category/category.service";
import { AttributeService } from "@/modules/attribute/attribute.service";
import { PictureService } from "@/modules/picture/picture.service";
import { AttributeValueValidator } from "./attribute-value.validator";
import { to_product_view } from "./product.mapper";
import { ProductRepository } from "./product.repository";
import { CreateProductDto } from "./dto/create-product.dto";
import { SetRecommendationsDto, UpdateProductDto } from "./dto/update-product.dto";
import { CreateVariantDto } from "./dto/variant.dto";

@Injectable()
export class ProductService {
  constructor(
    private readonly product_repository: ProductRepository,
    private readonly attribute_value_validator: AttributeValueValidator,
    private readonly category_service: CategoryService,
    private readonly attribute_service: AttributeService,
    private readonly picture_service: PictureService,
    private readonly event_emitter: EventEmitter2,
  ) {}

  /** Витрина закэширована — после любой правки каталога её надо сбросить. */
  private notify_catalog_changed(): void {
    this.event_emitter.emit(CATALOG_CHANGED_EVENT);
  }

  async find_public_one(id: string) {
    const product = await this.product_repository.find_by_id(
      id,
      PUBLIC_STATUSES,
    );
    if (!product) {
      throw new NotFoundException("товар не найден");
    }
    return to_product_view(product, this.picture_service, PUBLIC_STATUSES);
  }

  async find_admin_all() {
    const products = await this.product_repository.find_many(ADMIN_STATUSES);
    return products.map((product) =>
      to_product_view(product, this.picture_service),
    );
  }

  async find_admin_one(id: string) {
    return to_product_view(await this.get_existing(id), this.picture_service);
  }

  /**
   * Для других модулей: проверить существование товара или варианта,
   * не заглядывая в их таблицы напрямую. Нужно modifier-модулю, чтобы
   * валидировать цели опций.
   */
  async exists(id: string): Promise<boolean> {
    return this.product_repository.exists(id);
  }

  async variant_exists(variant_id: string): Promise<boolean> {
    return this.product_repository.variant_exists(variant_id);
  }

  async variant_belongs(
    product_id: string,
    variant_id: string,
  ): Promise<boolean> {
    return this.product_repository.variant_belongs(product_id, variant_id);
  }

  async create(dto: CreateProductDto) {
    await this.assert_category_exists(dto.category_id);

    const media_type = dto.media_type ?? MediaType.EMOJI;
    assert_media_valid(media_type, dto.picture, dto.emoji);
    this.assert_availability_valid(dto.available_from, dto.available_to);
    assert_unique_languages(dto.translations);

    const default_index = this.resolve_default_index(dto.variants);
    const product_values = await this.attribute_value_validator.prepare(
      dto.attribute_values,
    );

    // Значения вариантов готовим заранее: если хоть одно невалидно,
    // товар не должен создаться вовсе.
    const variant_values = await Promise.all(
      dto.variants.map((variant) =>
        this.attribute_value_validator.prepare(variant.attribute_values),
      ),
    );

    // Явно присланные атрибуты важнее; иначе наследуем объявления из категории
    // (с их ролями), чтобы товар сразу знал свои оси и характеристики.
    const product_attributes =
      dto.attributes && dto.attributes.length > 0
        ? dto.attributes
        : await this.attribute_service.get_category_attribute_declarations(
            dto.category_id,
          );

    const created = await this.product_repository.create({
      id: nanoid(),
      category: { connect: { id: dto.category_id } },
      status: dto.status,
      media_type,
      picture: dto.picture,
      emoji: dto.emoji,
      gallery: dto.gallery ?? [],
      sort_number: dto.sort_number,
      available_from: dto.available_from,
      available_to: dto.available_to,
      translations: {
        create: dto.translations.map((translation) => ({
          id: nanoid(),
          language: translation.language,
          name: translation.name,
          description: translation.description,
        })),
      },
      attributes:
        product_attributes.length > 0
          ? {
              create: product_attributes.map((attribute) => ({
                id: nanoid(),
                attribute_id: attribute.attribute_id,
                role: attribute.role,
                sort_number: attribute.sort_number ?? 0,
              })),
            }
          : undefined,
      attribute_values: {
        create: product_values.map((value) => ({
          id: value.id,
          attribute_id: value.attribute_id,
          value_type: value.value_type,
          option_id: value.option_id,
          number_value: value.number_value,
          translations: {
            create: value.translations.map((translation) => ({
              id: translation.id,
              language: translation.language,
              text: translation.text,
            })),
          },
        })),
      },
      variants: {
        create: dto.variants.map((variant, index) => ({
          id: nanoid(),
          price: new Prisma.Decimal(variant.price),
          status: variant.status,
          picture: variant.picture,
          gallery: variant.gallery ?? [],
          wait: variant.wait,
          sort_number: variant.sort_number,
          is_default: index === default_index,
          translations: {
            create: (variant.translations ?? []).map((translation) => ({
              id: nanoid(),
              language: translation.language,
              name: translation.name,
            })),
          },
          attribute_values: {
            create: variant_values[index].map((value) => ({
              id: value.id,
              attribute_id: value.attribute_id,
              value_type: value.value_type,
              option_id: value.option_id,
              number_value: value.number_value,
              translations: {
                create: value.translations.map((translation) => ({
                  id: translation.id,
                  language: translation.language,
                  text: translation.text,
                })),
              },
            })),
          },
        })),
      },
    });

    this.notify_catalog_changed();
    return to_product_view(created, this.picture_service);
  }

  async update(id: string, dto: UpdateProductDto) {
    const existing = await this.get_existing(id);

    if (dto.category_id) {
      await this.assert_category_exists(dto.category_id);
    }

    const media_type = dto.media_type ?? existing.media_type;
    const picture = dto.picture ?? existing.picture ?? undefined;
    const emoji = dto.emoji ?? existing.emoji ?? undefined;
    assert_media_valid(media_type, picture, emoji);

    this.assert_availability_valid(
      dto.available_from ?? existing.available_from ?? undefined,
      dto.available_to ?? existing.available_to ?? undefined,
    );

    if (dto.translations) {
      assert_unique_languages(dto.translations);
    }

    const attribute_values = dto.attribute_values
      ? await this.attribute_value_validator.prepare(dto.attribute_values)
      : undefined;

    const data: Prisma.ProductUpdateInput = {
      status: dto.status,
      media_type: dto.media_type,
      picture: dto.picture,
      emoji: dto.emoji,
      gallery: dto.gallery,
      sort_number: dto.sort_number,
      available_from: dto.available_from,
      available_to: dto.available_to,
      ...(dto.category_id
        ? { category: { connect: { id: dto.category_id } } }
        : {}),
    };

    const updated = await this.product_repository.update(id, data, {
      translations: dto.translations,
      attributes: dto.attributes,
      attribute_values,
    });

    // Заменённые картинки удаляем из Cloudflare, чтобы не копить мусор.
    await this.picture_service.delete_replaced(
      existing.picture,
      existing.gallery,
      dto.picture,
      dto.gallery,
    );

    this.notify_catalog_changed();
    return to_product_view(updated, this.picture_service);
  }

  async remove(id: string): Promise<void> {
    const existing = await this.get_existing(id);

    // Собираем картинки товара и всех его вариантов до удаления из БД:
    // после delete связь с вариантами уже не поднять.
    const picture_ids = [
      existing.picture,
      ...existing.gallery,
      ...existing.variants.flatMap((variant) => [
        variant.picture,
        ...variant.gallery,
      ]),
    ];

    await this.product_repository.delete(id);
    await this.picture_service.delete_many(picture_ids);
    this.notify_catalog_changed();
  }

  async set_recommendations(id: string, dto: SetRecommendationsDto) {
    await this.get_existing(id);

    const ids = dto.product_ids;

    assert_no_duplicates(ids, "товары в списке не должны повторяться");

    if (ids.includes(id)) {
      throw new BadRequestException("товар не может рекомендовать сам себя");
    }

    if (ids.length > 0) {
      const found = await this.product_repository.count_existing_products(ids);
      if (found !== ids.length) {
        throw new BadRequestException("некоторые товары не найдены");
      }
    }

    await this.product_repository.set_recommendations(id, ids);
    this.notify_catalog_changed();

    return to_product_view(await this.get_existing(id), this.picture_service);
  }

  private async get_existing(id: string) {
    const product = await this.product_repository.find_by_id(id);
    if (!product) {
      throw new NotFoundException("товар не найден");
    }
    return product;
  }

  /** Спрашиваем владельца сущности, а не лезем в чужую таблицу. */
  private async assert_category_exists(category_id: string): Promise<void> {
    const exists = await this.category_service.exists(category_id);
    if (!exists) {
      throw new BadRequestException("категория не найдена");
    }
  }

  /**
   * Ровно один вариант по умолчанию. Ничего не отмечено — дефолтным
   * становится первый; отмечено несколько — это ошибка ввода.
   */
  private resolve_default_index(variants: CreateVariantDto[]): number {
    const marked = variants
      .map((variant, index) => (variant.is_default ? index : -1))
      .filter((index) => index >= 0);

    if (marked.length > 1) {
      throw new BadRequestException(
        "только один вариант может быть выбран по умолчанию",
      );
    }

    return marked.length === 1 ? marked[0] : 0;
  }

  /**
   * Либо оба конца интервала, либо ни одного: «доступен с 10:00» без конца
   * не имеет смысла. from > to — легальный ночной интервал.
   */
  private assert_availability_valid(from?: number, to?: number): void {
    const has_from = from !== undefined && from !== null;
    const has_to = to !== undefined && to !== null;

    if (has_from !== has_to) {
      throw new BadRequestException(
        "available_from и available_to задаются вместе",
      );
    }
  }
}
