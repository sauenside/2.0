import { EventEmitter2 } from "@nestjs/event-emitter";
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Prisma } from "@/shared/database/prisma";
import { CATALOG_CHANGED_EVENT } from "@/shared/common/constants";
import {
  assert_no_duplicates,
  assert_unique_languages,
} from "@/shared/common/validators";
import { PictureService } from "@/modules/picture/picture.service";
import { AttributeValueValidator } from "../attribute-value.validator";
import { CreateVariantDto, UpdateVariantDto } from "../dto/variant.dto";
import { GenerateVariantsDto } from "../dto/generate-variants.dto";
import { to_variant_view } from "../product.mapper";
import { VariantRepository } from "./variant.repository";

/** Предохранитель от случайной генерации гигантской матрицы за один запрос. */
const MAX_GENERATED_VARIANTS = 200;

@Injectable()
export class VariantService {
  constructor(
    private readonly variant_repository: VariantRepository,
    private readonly attribute_value_validator: AttributeValueValidator,
    private readonly picture_service: PictureService,
    private readonly event_emitter: EventEmitter2,
  ) {}

  /** Витрина закэширована — после любой правки каталога её надо сбросить. */
  private notify_catalog_changed(): void {
    this.event_emitter.emit(CATALOG_CHANGED_EVENT);
  }


  async create(product_id: string, dto: CreateVariantDto) {
    await this.assert_product_exists(product_id);
    if (dto.translations) {
      assert_unique_languages(dto.translations);
    }

    const attribute_values = await this.attribute_value_validator.prepare(
      dto.attribute_values,
    );

    // Первый вариант товара обязан быть дефолтным — иначе у товара
    // не окажется варианта по умолчанию вовсе.
    const existing_count = await this.variant_repository.count_by_product(
      product_id,
    );
    const make_default = dto.is_default === true || existing_count === 0;

    const variant = await this.variant_repository.create(
      product_id,
      {
        price: new Prisma.Decimal(dto.price),
        status: dto.status,
        picture: dto.picture,
        gallery: dto.gallery ?? [],
        wait: dto.wait,
        sort_number: dto.sort_number,
      },
      dto.translations ?? [],
      attribute_values,
      make_default,
    );

    this.notify_catalog_changed();
    return to_variant_view(variant, this.picture_service);
  }

  async update(product_id: string, id: string, dto: UpdateVariantDto) {
    const existing = await this.get_existing(product_id, id);

    if (dto.translations) {
      assert_unique_languages(dto.translations);
    }

    if (dto.is_default === false && existing.is_default) {
      throw new BadRequestException(
        "снять флаг по умолчанию можно, только назначив его другому варианту",
      );
    }

    const attribute_values = dto.attribute_values
      ? await this.attribute_value_validator.prepare(dto.attribute_values)
      : undefined;

    const data: Prisma.ProductVariantUpdateInput = {
      status: dto.status,
      picture: dto.picture,
      gallery: dto.gallery,
      wait: dto.wait,
      sort_number: dto.sort_number,
      ...(dto.price !== undefined
        ? { price: new Prisma.Decimal(dto.price) }
        : {}),
      ...(dto.is_default === true ? { is_default: true } : {}),
    };

    const variant = await this.variant_repository.update(
      id,
      product_id,
      data,
      dto.translations,
      attribute_values,
      dto.is_default === true,
    );

    // Заменённые картинки варианта чистим из Cloudflare.
    await this.picture_service.delete_replaced(
      existing.picture,
      existing.gallery,
      dto.picture,
      dto.gallery,
    );

    this.notify_catalog_changed();
    return to_variant_view(variant, this.picture_service);
  }

  async remove(product_id: string, id: string): Promise<void> {
    const existing = await this.get_existing(product_id, id);

    const count = await this.variant_repository.count_by_product(product_id);
    if (count <= 1) {
      throw new ConflictException(
        "нельзя удалить последний вариант: у товара не останется цены",
      );
    }

    await this.variant_repository.delete(id);
    await this.variant_repository.ensure_default(product_id);
    await this.picture_service.delete_many([
      existing.picture,
      ...existing.gallery,
    ]);
    this.notify_catalog_changed();
  }

  /**
   * Создаёт варианты-заготовки по осям: декартово произведение выбранных
   * опций, пропуская уже существующие комбинации. Ровно один дефолт: если у
   * товара ещё нет вариантов — дефолтным станет первый созданный.
   */
  async generate(product_id: string, dto: GenerateVariantsDto): Promise<void> {
    await this.assert_product_exists(product_id);

    const product_axes = await this.variant_repository.find_product_axes(
      product_id,
    );
    const axis_options = new Map(
      product_axes.map((axis) => [axis.attribute_id, new Set(axis.option_ids)]),
    );

    assert_no_duplicates(
      dto.axes.map((axis) => axis.attribute_id),
      "ось не должна повторяться",
    );

    for (const axis of dto.axes) {
      const allowed = axis_options.get(axis.attribute_id);
      if (!allowed) {
        throw new BadRequestException(
          "атрибут не подключён к товару как ось (role=AXIS)",
        );
      }
      assert_no_duplicates(axis.option_ids, "опция не должна повторяться в оси");
      for (const option_id of axis.option_ids) {
        if (!allowed.has(option_id)) {
          throw new BadRequestException("опция не принадлежит атрибуту оси");
        }
      }
    }

    const combos = this.cartesian(dto.axes);
    if (combos.length > MAX_GENERATED_VARIANTS) {
      throw new BadRequestException(
        `слишком много комбинаций (${combos.length}), максимум ${MAX_GENERATED_VARIANTS}`,
      );
    }

    const axis_ids = dto.axes.map((axis) => axis.attribute_id);
    const rows = await this.variant_repository.find_variant_option_values(
      product_id,
    );
    const existing = this.build_signatures(rows, axis_ids);
    const new_combos = combos.filter(
      (combo) => !existing.has(this.signature(combo)),
    );

    const existing_count = await this.variant_repository.count_by_product(
      product_id,
    );

    await this.variant_repository.generate(
      product_id,
      new_combos,
      new Prisma.Decimal(dto.base_price),
      dto.status,
      existing_count === 0,
    );

    this.notify_catalog_changed();
  }

  /** Декартово произведение опций по осям. */
  private cartesian(
    axes: { attribute_id: string; option_ids: string[] }[],
  ): { attribute_id: string; option_id: string }[][] {
    let result: { attribute_id: string; option_id: string }[][] = [[]];
    for (const axis of axes) {
      const next: { attribute_id: string; option_id: string }[][] = [];
      for (const combo of result) {
        for (const option_id of axis.option_ids) {
          next.push([...combo, { attribute_id: axis.attribute_id, option_id }]);
        }
      }
      result = next;
    }
    return result;
  }

  /** Подпись комбинации по осям — порядок опций не важен. */
  private signature(
    values: { attribute_id: string; option_id: string | null }[],
  ): string {
    return values
      .map((value) => `${value.attribute_id}:${value.option_id ?? "∅"}`)
      .sort()
      .join("|");
  }

  /** Подписи существующих вариантов по заданным осям. */
  private build_signatures(
    rows: { variant_id: string; attribute_id: string; option_id: string | null }[],
    axis_ids: string[],
  ): Set<string> {
    const axis_set = new Set(axis_ids);
    const by_variant = new Map<string, Map<string, string | null>>();

    for (const row of rows) {
      if (!axis_set.has(row.attribute_id)) {
        continue;
      }
      if (!by_variant.has(row.variant_id)) {
        by_variant.set(row.variant_id, new Map());
      }
      by_variant.get(row.variant_id)!.set(row.attribute_id, row.option_id);
    }

    const signatures = new Set<string>();
    for (const values of by_variant.values()) {
      const combo = axis_ids.map((attribute_id) => ({
        attribute_id,
        option_id: values.get(attribute_id) ?? null,
      }));
      signatures.add(this.signature(combo));
    }
    return signatures;
  }

  private async get_existing(product_id: string, id: string) {
    await this.assert_product_exists(product_id);

    const variant = await this.variant_repository.find_by_id(id);
    if (!variant || variant.product_id !== product_id) {
      throw new NotFoundException("вариант не найден");
    }
    return variant;
  }

  private async assert_product_exists(product_id: string): Promise<void> {
    const exists = await this.variant_repository.product_exists(product_id);
    if (!exists) {
      throw new NotFoundException("товар не найден");
    }
  }
}
