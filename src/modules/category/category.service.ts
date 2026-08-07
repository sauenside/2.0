import { EventEmitter2 } from "@nestjs/event-emitter";
import {
  BadRequestException,
  ConflictException,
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
  assert_unique_languages,
} from "@/shared/common/validators";
import { PictureService } from "@/modules/picture/picture.service";
import { CategoryRepository } from "./category.repository";
import {
  build_tree,
  CategoryNode,
  to_flat_node,
} from "./category.mapper";
import { CreateCategoryDto } from "./dto/create-category.dto";
import { UpdateCategoryDto } from "./dto/update-category.dto";

@Injectable()
export class CategoryService {
  constructor(
    private readonly category_repository: CategoryRepository,
    private readonly picture_service: PictureService,
    private readonly event_emitter: EventEmitter2,
  ) {}

  /** Витрина закэширована — после любой правки каталога её надо сбросить. */
  private notify_catalog_changed(): void {
    this.event_emitter.emit(CATALOG_CHANGED_EVENT);
  }


  async find_public_tree(): Promise<CategoryNode[]> {
    const categories = await this.category_repository.find_many(
      PUBLIC_STATUSES,
    );
    return build_tree(categories, this.picture_service);
  }

  async find_admin_tree(): Promise<CategoryNode[]> {
    const categories = await this.category_repository.find_many(ADMIN_STATUSES);
    return build_tree(categories, this.picture_service);
  }

  async find_one(id: string): Promise<CategoryNode> {
    const category = await this.get_existing(id);
    return to_flat_node(category, this.picture_service);
  }

  /**
   * Для других модулей: проверить существование категории, не заглядывая
   * в её таблицу напрямую.
   */
  async exists(id: string): Promise<boolean> {
    return this.category_repository.exists(id);
  }

  async create(dto: CreateCategoryDto): Promise<CategoryNode> {
    const media_type = dto.media_type ?? MediaType.EMOJI;

    assert_media_valid(media_type, dto.picture, dto.emoji);
    assert_unique_languages(dto.translations);
    await this.assert_parent_exists(dto.parent_id);

    const created = await this.category_repository.create({
      id: nanoid(),
      parent: dto.parent_id
        ? { connect: { id: dto.parent_id } }
        : undefined,
      status: dto.status,
      media_type,
      picture: dto.picture,
      emoji: dto.emoji,
      sort_number: dto.sort_number,
      translations: {
        create: dto.translations.map((translation) => ({
          id: nanoid(),
          language: translation.language,
          name: translation.name,
        })),
      },
    });

    this.notify_catalog_changed();
    return to_flat_node(created, this.picture_service);
  }

  async update(id: string, dto: UpdateCategoryDto): Promise<CategoryNode> {
    const existing = await this.get_existing(id);

    const media_type = dto.media_type ?? existing.media_type;
    const picture = dto.picture ?? existing.picture ?? undefined;
    const emoji = dto.emoji ?? existing.emoji ?? undefined;

    assert_media_valid(media_type, picture, emoji);

    if (dto.translations) {
      assert_unique_languages(dto.translations);
    }

    if (dto.parent_id !== undefined && dto.parent_id) {
      await this.assert_parent_exists(dto.parent_id);
      await this.assert_no_cycle(id, dto.parent_id);
    }

    const data: Prisma.CategoryUpdateInput = {
      status: dto.status,
      media_type: dto.media_type,
      picture: dto.picture,
      emoji: dto.emoji,
      sort_number: dto.sort_number,
      ...(dto.parent_id !== undefined
        ? dto.parent_id
          ? { parent: { connect: { id: dto.parent_id } } }
          : { parent: { disconnect: true } }
        : {}),
    };

    const updated = await this.category_repository.update(
      id,
      data,
      dto.translations,
    );

    // Категория без галереи — чистим только заменённое одиночное фото.
    await this.picture_service.delete_replaced(
      existing.picture,
      undefined,
      dto.picture,
      undefined,
    );

    this.notify_catalog_changed();
    return to_flat_node(updated, this.picture_service);
  }

  async remove(id: string): Promise<void> {
    const existing = await this.get_existing(id);

    const children_count = await this.category_repository.count_children(id);
    if (children_count > 0) {
      throw new ConflictException(
        "нельзя удалить категорию с подкатегориями",
      );
    }

    const products_count = await this.category_repository.count_products(id);
    if (products_count > 0) {
      throw new ConflictException("нельзя удалить категорию с товарами");
    }

    await this.category_repository.delete(id);
    await this.picture_service.delete_many([existing.picture]);
    this.notify_catalog_changed();
  }

  private async get_existing(id: string) {
    const category = await this.category_repository.find_by_id(id);
    if (!category) {
      throw new NotFoundException("категория не найдена");
    }
    return category;
  }

  private async assert_parent_exists(parent_id?: string): Promise<void> {
    if (!parent_id) {
      return;
    }
    const parent = await this.category_repository.find_by_id(parent_id);
    if (!parent) {
      throw new BadRequestException("родительская категория не найдена");
    }
  }

  /**
   * Запрещает делать родителем самого себя или своего потомка: такой цикл
   * оторвал бы поддерево от корней, и оно молча исчезло бы из дерева.
   */
  private async assert_no_cycle(id: string, parent_id: string): Promise<void> {
    let current: string | null = parent_id;

    while (current !== null) {
      if (current === id) {
        throw new BadRequestException(
          "категория не может быть родителем самой себе или своего потомка",
        );
      }
      const ancestor = await this.category_repository.find_by_id(current);
      current = ancestor?.parent_id ?? null;
    }
  }
}
