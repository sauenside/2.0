import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { nanoid } from "nanoid";
import { AttributeRole, AttributeValueType } from "@/shared/database/prisma";
import { ADMIN_STATUSES } from "@/shared/common/constants";
import {
  assert_no_duplicates,
  assert_unique_languages,
} from "@/shared/common/validators";
import { CategoryService } from "@/modules/category/category.service";
import {
  AttributeRepository,
  AttributeWithRelations,
} from "./attribute.repository";
import {
  AttributeOptionView,
  AttributeView,
  to_attribute_view,
  to_option_view,
} from "./attribute.mapper";
import { CreateAttributeOptionDto, UpdateAttributeOptionDto } from "./dto/attribute-option.dto";
import { CreateAttributeDto } from "./dto/create-attribute.dto";
import { SetCategoryAttributesDto } from "./dto/set-category-attributes.dto";
import { UpdateAttributeDto } from "./dto/update-attribute.dto";

@Injectable()
export class AttributeService {
  constructor(
    private readonly attribute_repository: AttributeRepository,
    private readonly category_service: CategoryService,
  ) {}

  async find_all(): Promise<AttributeView[]> {
    const attributes = await this.attribute_repository.find_many(
      ADMIN_STATUSES,
    );
    return attributes.map(to_attribute_view);
  }

  async find_one(id: string): Promise<AttributeView> {
    return to_attribute_view(await this.get_existing(id));
  }

  /**
   * Для других модулей: атрибуты с опциями «как есть», без маппинга в view.
   * Нужен product-модулю, чтобы проверять форму значений, не заглядывая
   * в таблицы атрибутов напрямую.
   */
  async find_by_ids(ids: string[]): Promise<AttributeWithRelations[]> {
    return this.attribute_repository.find_by_ids(ids);
  }

  async create(dto: CreateAttributeDto): Promise<AttributeView> {
    assert_unique_languages(dto.translations);

    const created = await this.attribute_repository.create({
      id: nanoid(),
      value_type: dto.value_type,
      status: dto.status,
      translations: {
        create: dto.translations.map((translation) => ({
          id: nanoid(),
          language: translation.language,
          name: translation.name,
        })),
      },
    });

    return to_attribute_view(created);
  }

  async update(id: string, dto: UpdateAttributeDto): Promise<AttributeView> {
    const existing = await this.get_existing(id);

    if (dto.translations) {
      assert_unique_languages(dto.translations);
    }

    // Композитный FK в базе запрещает менять value_type при живых значениях.
    // Проверяем заранее, чтобы отдать 409 вместо сырой ошибки Postgres.
    if (dto.value_type && dto.value_type !== existing.value_type) {
      const values_count = await this.attribute_repository.count_values(id);
      if (values_count > 0) {
        throw new ConflictException(
          "нельзя изменить тип значения: у атрибута есть заполненные значения",
        );
      }
      await this.assert_no_options_for_non_option_type(existing, dto.value_type);
    }

    const updated = await this.attribute_repository.update(
      id,
      { value_type: dto.value_type, status: dto.status },
      dto.translations,
    );

    return to_attribute_view(updated);
  }

  async remove(id: string): Promise<void> {
    await this.get_existing(id);

    const usages = await this.attribute_repository.count_usages(id);
    if (usages > 0) {
      throw new ConflictException(
        "нельзя удалить атрибут: он используется в товарах или категориях",
      );
    }

    await this.attribute_repository.delete(id);
  }

  // --- опции ---

  async create_option(
    attribute_id: string,
    dto: CreateAttributeOptionDto,
  ): Promise<AttributeOptionView> {
    const attribute = await this.get_existing(attribute_id);
    this.assert_option_type(attribute);
    assert_unique_languages(dto.translations);

    const option = await this.attribute_repository.create_option(
      attribute_id,
      dto.sort_number,
      dto.translations,
    );

    return to_option_view(option);
  }

  async update_option(
    attribute_id: string,
    option_id: string,
    dto: UpdateAttributeOptionDto,
  ): Promise<AttributeOptionView> {
    await this.get_existing_option(attribute_id, option_id);

    if (dto.translations) {
      assert_unique_languages(dto.translations);
    }

    const option = await this.attribute_repository.update_option(
      option_id,
      dto.sort_number,
      dto.translations,
    );

    return to_option_view(option);
  }

  async remove_option(attribute_id: string, option_id: string): Promise<void> {
    await this.get_existing_option(attribute_id, option_id);

    const usages = await this.attribute_repository.count_option_usages(
      option_id,
    );
    if (usages > 0) {
      throw new ConflictException(
        "нельзя удалить опцию: она выбрана в товарах",
      );
    }

    await this.attribute_repository.delete_option(option_id);
  }

  // --- связь с категорией ---

  async find_category_attributes(category_id: string) {
    await this.assert_category_exists(category_id);

    const links = await this.attribute_repository.find_category_attributes(
      category_id,
    );
    // Роль и порядок живут на связи, поэтому добавляем их к view атрибута.
    return links.map((link) => ({
      ...to_attribute_view(link.attribute),
      role: link.role,
      sort_number: link.sort_number,
    }));
  }

  /**
   * Для product-модуля: объявления атрибутов категории (attribute_id + роль),
   * чтобы унаследовать их в товар при создании.
   */
  async get_category_attribute_declarations(
    category_id: string,
  ): Promise<{ attribute_id: string; role: AttributeRole; sort_number: number }[]> {
    return this.attribute_repository.find_category_attribute_links(category_id);
  }

  async set_category_attributes(
    category_id: string,
    dto: SetCategoryAttributesDto,
  ): Promise<AttributeView[]> {
    await this.assert_category_exists(category_id);

    const ids = dto.attributes.map((item) => item.attribute_id);
    assert_no_duplicates(ids, "атрибуты в списке не должны повторяться");
    await this.assert_attributes_exist(ids);

    await this.attribute_repository.set_category_attributes(
      category_id,
      dto.attributes,
    );

    return this.find_category_attributes(category_id);
  }

  // --- вспомогательное ---

  private async get_existing(id: string): Promise<AttributeWithRelations> {
    const attribute = await this.attribute_repository.find_by_id(id);
    if (!attribute) {
      throw new NotFoundException("атрибут не найден");
    }
    return attribute;
  }

  private async get_existing_option(attribute_id: string, option_id: string) {
    await this.get_existing(attribute_id);

    const option = await this.attribute_repository.find_option(option_id);
    if (!option || option.attribute_id !== attribute_id) {
      throw new NotFoundException("опция не найдена");
    }
    return option;
  }

  private assert_option_type(attribute: AttributeWithRelations): void {
    if (attribute.value_type !== AttributeValueType.OPTION) {
      throw new BadRequestException(
        "опции доступны только для атрибутов с value_type=OPTION",
      );
    }
  }

  private async assert_no_options_for_non_option_type(
    attribute: AttributeWithRelations,
    next_type: AttributeValueType,
  ): Promise<void> {
    if (next_type !== AttributeValueType.OPTION && attribute.options.length > 0) {
      throw new ConflictException(
        "нельзя сменить тип: у атрибута есть опции, сначала удалите их",
      );
    }
  }

  private async assert_attributes_exist(ids: string[]): Promise<void> {
    if (ids.length === 0) {
      return;
    }
    const found = await this.attribute_repository.count_existing_attributes(ids);
    if (found !== ids.length) {
      throw new BadRequestException("некоторые атрибуты не найдены");
    }
  }

  /** Спрашиваем владельца сущности, а не лезем в чужую таблицу. */
  private async assert_category_exists(category_id: string): Promise<void> {
    const exists = await this.category_service.exists(category_id);
    if (!exists) {
      throw new NotFoundException("категория не найдена");
    }
  }
}
