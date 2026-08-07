import { Injectable, NotFoundException } from "@nestjs/common";
import { nanoid } from "nanoid";
import { Status } from "@/shared/database/prisma";
import { ADMIN_STATUSES, PUBLIC_STATUSES } from "@/shared/common/constants";
import { DEFAULT_PAGE_LIMIT } from "@/shared/common/dto";
import { assert_unique_languages } from "@/shared/common/validators";
import { PictureService } from "@/modules/picture/picture.service";
import { CreatePostDto } from "./dto/create-post.dto";
import { PostQueryDto } from "./dto/post-query.dto";
import { UpdatePostDto } from "./dto/update-post.dto";
import { to_post_list_item, to_post_view } from "./post.mapper";
import { PostRepository, PostWithTranslations } from "./post.repository";

@Injectable()
export class PostService {
  constructor(
    private readonly post_repository: PostRepository,
    private readonly picture_service: PictureService,
  ) {}

  async find_public_page(query: PostQueryDto) {
    return this.find_page(query, PUBLIC_STATUSES);
  }

  async find_admin_page(query: PostQueryDto) {
    return this.find_page(query, ADMIN_STATUSES);
  }

  async find_public_one(id: string) {
    const post = await this.post_repository.find_by_id(id, PUBLIC_STATUSES);
    if (!post) {
      throw new NotFoundException("публикация не найдена");
    }
    return to_post_view(post, this.picture_service);
  }

  async find_admin_one(id: string) {
    return to_post_view(await this.get_existing(id), this.picture_service);
  }

  async create(dto: CreatePostDto) {
    assert_unique_languages(dto.translations);

    const created = await this.post_repository.create({
      id: nanoid(),
      type: dto.type,
      picture: dto.picture,
      gallery: dto.gallery ?? [],
      status: dto.status,
      published_at: dto.published_at ? new Date(dto.published_at) : null,
      sort_number: dto.sort_number,
      translations: {
        create: dto.translations.map((translation) => ({
          id: nanoid(),
          language: translation.language,
          title: translation.title,
          content: translation.content,
        })),
      },
    });

    return to_post_view(created, this.picture_service);
  }

  async update(id: string, dto: UpdatePostDto) {
    const existing = await this.get_existing(id);

    if (dto.translations) {
      assert_unique_languages(dto.translations);
    }

    const updated = await this.post_repository.update(
      id,
      {
        type: dto.type,
        picture: dto.picture,
        gallery: dto.gallery,
        status: dto.status,
        published_at:
          dto.published_at !== undefined
            ? dto.published_at
              ? new Date(dto.published_at)
              : null
            : undefined,
        sort_number: dto.sort_number,
      },
      dto.translations,
    );

    // Заменённые картинки чистим из Cloudflare.
    await this.picture_service.delete_replaced(
      existing.picture,
      existing.gallery,
      dto.picture,
      dto.gallery,
    );

    return to_post_view(updated, this.picture_service);
  }

  /** На публикацию никто не ссылается, поэтому удаление свободное. */
  async remove(id: string): Promise<void> {
    const existing = await this.get_existing(id);
    await this.post_repository.delete(id);
    await this.picture_service.delete_many([
      existing.picture,
      ...existing.gallery,
    ]);
  }

  private async find_page(query: PostQueryDto, statuses: Status[]) {
    const limit = query.limit ?? DEFAULT_PAGE_LIMIT;
    const offset = query.offset ?? 0;

    const { items, total } = await this.post_repository.find_page({
      statuses,
      type: query.type,
      limit,
      offset,
    });

    return {
      items: items.map((post) => to_post_list_item(post, this.picture_service)),
      total,
      limit,
      offset,
    };
  }

  private async get_existing(id: string): Promise<PostWithTranslations> {
    const post = await this.post_repository.find_by_id(id);
    if (!post) {
      throw new NotFoundException("публикация не найдена");
    }
    return post;
  }
}
