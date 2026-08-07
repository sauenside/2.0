import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { nanoid } from "nanoid";
import { Prisma } from "@/shared/database/prisma";
import { ADMIN_STATUSES } from "@/shared/common/constants";
import {
  assert_no_duplicates,
  assert_unique_languages,
} from "@/shared/common/validators";
import { CompositeService } from "@/modules/composite/composite.service";
import { ProductService } from "@/modules/product/product.service";
import { CreateModifierDto } from "./dto/create-modifier.dto";
import { CreateModifierOptionDto, UpdateModifierOptionDto } from "./dto/modifier-option.dto";
import { SetProductModifiersDto } from "./dto/set-product-modifiers.dto";
import { UpdateModifierDto } from "./dto/update-modifier.dto";
import { to_modifier_view } from "./modifier.mapper";
import {
  ModifierRepository,
  ModifierWithRelations,
} from "./modifier.repository";

@Injectable()
export class ModifierService {
  constructor(
    private readonly modifier_repository: ModifierRepository,
    private readonly product_service: ProductService,
    private readonly composite_service: CompositeService,
  ) {}

  async find_all() {
    const modifiers = await this.modifier_repository.find_many(ADMIN_STATUSES);
    return modifiers.map(to_modifier_view);
  }

  async find_one(id: string) {
    return to_modifier_view(await this.get_existing(id));
  }

  async create(dto: CreateModifierDto) {
    assert_unique_languages(dto.translations);
    this.assert_bounds_valid(dto.minimum ?? 0, dto.maximum);

    const created = await this.modifier_repository.create({
      id: nanoid(),
      minimum: dto.minimum,
      maximum: dto.maximum,
      status: dto.status,
      sort_number: dto.sort_number,
      translations: {
        create: dto.translations.map((translation) => ({
          id: nanoid(),
          language: translation.language,
          name: translation.name,
        })),
      },
    });

    return to_modifier_view(created);
  }

  async update(id: string, dto: UpdateModifierDto) {
    const existing = await this.get_existing(id);

    if (dto.translations) {
      assert_unique_languages(dto.translations);
    }

    const minimum = dto.minimum ?? existing.minimum;
    const maximum = dto.maximum ?? existing.maximum;
    this.assert_bounds_valid(minimum, maximum);

    // Снижение maximum не должно оставить больше предвыбранных опций, чем можно выбрать.
    const default_chosen = await this.modifier_repository.count_default_chosen(
      id,
    );
    if (default_chosen > maximum) {
      throw new BadRequestException(
        `предвыбранных опций ${default_chosen}, это больше нового maximum ${maximum}`,
      );
    }

    const updated = await this.modifier_repository.update(
      id,
      {
        minimum: dto.minimum,
        maximum: dto.maximum,
        status: dto.status,
        sort_number: dto.sort_number,
      },
      dto.translations,
    );

    return to_modifier_view(updated);
  }

  async remove(id: string): Promise<void> {
    await this.get_existing(id);

    // В схеме стоит Cascade: без этой проверки удаление молча отвязало бы
    // модификатор от всех товаров.
    const links = await this.modifier_repository.count_product_links(id);
    if (links > 0) {
      throw new ConflictException(
        "нельзя удалить модификатор: он используется в товарах",
      );
    }

    await this.modifier_repository.delete(id);
  }

  // --- опции ---

  async create_option(modifier_id: string, dto: CreateModifierOptionDto) {
    const modifier = await this.get_existing(modifier_id);

    await this.assert_target_valid(
      dto.composite_id,
      dto.product_id,
      dto.variant_id,
    );

    if (dto.is_default_chosen) {
      await this.assert_default_chosen_fits(modifier_id, modifier.maximum);
    }

    const option = await this.modifier_repository.create_option(modifier_id, {
      composite_id: dto.composite_id ?? null,
      product_id: dto.product_id ?? null,
      variant_id: dto.variant_id ?? null,
      quantity: dto.quantity,
      price: dto.price !== undefined ? new Prisma.Decimal(dto.price) : undefined,
      is_default_chosen: dto.is_default_chosen,
      sort_number: dto.sort_number,
    });

    return to_modifier_view(await this.get_existing(modifier_id)).options.find(
      (item) => item.id === option.id,
    );
  }

  async update_option(
    modifier_id: string,
    option_id: string,
    dto: UpdateModifierOptionDto,
  ) {
    const modifier = await this.get_existing(modifier_id);
    const existing = await this.get_existing_option(modifier_id, option_id);

    const target_changed =
      dto.composite_id !== undefined ||
      dto.product_id !== undefined ||
      dto.variant_id !== undefined;

    // При смене цели старые ссылки не наследуются: иначе получилось бы
    // две цели сразу, что запрещено и CHECK-ом в базе.
    if (target_changed) {
      await this.assert_target_valid(
        dto.composite_id,
        dto.product_id,
        dto.variant_id,
      );
    }

    if (dto.is_default_chosen) {
      await this.assert_default_chosen_fits(
        modifier_id,
        modifier.maximum,
        option_id,
      );
    }

    await this.modifier_repository.update_option(option_id, {
      quantity: dto.quantity,
      price: dto.price !== undefined ? new Prisma.Decimal(dto.price) : undefined,
      is_default_chosen: dto.is_default_chosen,
      sort_number: dto.sort_number,
      ...(target_changed
        ? {
            composite: dto.composite_id
              ? { connect: { id: dto.composite_id } }
              : { disconnect: true },
            product: dto.product_id
              ? { connect: { id: dto.product_id } }
              : { disconnect: true },
            variant: dto.variant_id
              ? { connect: { id: dto.variant_id } }
              : { disconnect: true },
          }
        : {}),
    });

    return to_modifier_view(await this.get_existing(modifier_id)).options.find(
      (item) => item.id === option_id,
    );
  }

  async remove_option(modifier_id: string, option_id: string): Promise<void> {
    await this.get_existing_option(modifier_id, option_id);
    await this.modifier_repository.delete_option(option_id);
  }

  // --- связь с товаром ---

  async find_product_modifiers(product_id: string) {
    await this.assert_product_exists(product_id);

    const links = await this.modifier_repository.find_product_modifiers(
      product_id,
    );
    return links.map((link) => to_modifier_view(link.modifier));
  }

  async set_product_modifiers(
    product_id: string,
    dto: SetProductModifiersDto,
  ) {
    await this.assert_product_exists(product_id);

    const ids = dto.modifiers.map((item) => item.modifier_id);
    assert_no_duplicates(ids, "модификаторы в списке не должны повторяться");

    if (ids.length > 0) {
      const found = await this.modifier_repository.count_existing_modifiers(
        ids,
      );
      if (found !== ids.length) {
        throw new BadRequestException("некоторые модификаторы не найдены");
      }
    }

    await this.modifier_repository.set_product_modifiers(
      product_id,
      dto.modifiers,
    );

    return this.find_product_modifiers(product_id);
  }

  // --- вспомогательное ---

  private async get_existing(id: string): Promise<ModifierWithRelations> {
    const modifier = await this.modifier_repository.find_by_id(id);
    if (!modifier) {
      throw new NotFoundException("модификатор не найден");
    }
    return modifier;
  }

  private async get_existing_option(modifier_id: string, option_id: string) {
    const option = await this.modifier_repository.find_option(option_id);
    if (!option || option.modifier_id !== modifier_id) {
      throw new NotFoundException("опция не найдена");
    }
    return option;
  }

  private assert_bounds_valid(minimum: number, maximum: number): void {
    if (maximum < minimum) {
      throw new BadRequestException(
        "maximum не может быть меньше minimum",
      );
    }
  }

  /**
   * Опция ссылается ровно на одну сущность — это же гарантирует CHECK
   * modifier_option_target_check, но своя проверка даёт понятный ответ.
   */
  private async assert_target_valid(
    composite_id?: string,
    product_id?: string,
    variant_id?: string,
  ): Promise<void> {
    const targets = [composite_id, product_id, variant_id].filter(Boolean);

    if (targets.length === 0) {
      throw new BadRequestException(
        "опция должна ссылаться на состав, товар или вариант",
      );
    }

    if (targets.length > 1) {
      throw new BadRequestException(
        "опция должна ссылаться ровно на одну сущность",
      );
    }

    if (composite_id && !(await this.composite_service.exists(composite_id))) {
      throw new BadRequestException("состав не найден");
    }

    if (product_id && !(await this.product_service.exists(product_id))) {
      throw new BadRequestException("товар не найден");
    }

    if (variant_id && !(await this.product_service.variant_exists(variant_id))) {
      throw new BadRequestException("вариант не найден");
    }
  }

  /**
   * Предвыбранных опций не должно быть больше maximum — иначе корзина
   * открывается сразу в невалидном состоянии.
   */
  private async assert_default_chosen_fits(
    modifier_id: string,
    maximum: number,
    except_option_id?: string,
  ): Promise<void> {
    const current = await this.modifier_repository.count_default_chosen(
      modifier_id,
      except_option_id,
    );

    if (current + 1 > maximum) {
      throw new BadRequestException(
        `нельзя предвыбрать больше ${maximum} опций`,
      );
    }
  }

  private async assert_product_exists(product_id: string): Promise<void> {
    if (!(await this.product_service.exists(product_id))) {
      throw new NotFoundException("товар не найден");
    }
  }
}
