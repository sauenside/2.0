import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { nanoid } from "nanoid";
import { Review } from "@/shared/database/prisma";
import { DEFAULT_PAGE_LIMIT } from "@/shared/common/dto";
import { SettingsService } from "@/modules/settings/settings.service";
import {
  to_review_admin_view,
  to_review_public_view,
} from "./review.mapper";
import { ReviewRepository } from "./review.repository";
import { CreateReviewDto } from "./dto/create-review.dto";
import { AdminReviewQueryDto } from "./dto/admin-review-query.dto";
import { ReviewQueryDto } from "./dto/review-query.dto";
import { UpdateReviewStatusDto } from "./dto/update-review-status.dto";

@Injectable()
export class ReviewService {
  constructor(
    private readonly review_repository: ReviewRepository,
    private readonly settings_service: SettingsService,
  ) {}

  /**
   * Приём отзыва не зависит от reviews_enabled: флаг гасит только публичный
   * показ. Новый отзыв всегда уходит в PENDING и ждёт модерации.
   */
  async submit(dto: CreateReviewDto) {
    const limit = await this.settings_service.get_review_limit_per_phone();

    const created = await this.review_repository.create_within_limit(
      {
        id: nanoid(),
        name: dto.name,
        phone_number: dto.phone_number,
        type: dto.type,
        message: dto.message,
        rating: dto.rating ?? null,
      },
      limit,
    );

    if (!created) {
      throw new ConflictException(
        "с этого номера уже оставлено максимальное число отзывов",
      );
    }

    return to_review_public_view(created);
  }

  async find_public_page(query: ReviewQueryDto) {
    // Выключенный флаг прячет весь публичный блок отзывов целиком.
    if (!(await this.settings_service.is_reviews_enabled())) {
      throw new ForbiddenException("отзывы отключены");
    }

    const limit = query.limit ?? DEFAULT_PAGE_LIMIT;
    const offset = query.offset ?? 0;

    const { items, total } = await this.review_repository.find_public_page({
      type: query.type,
      limit,
      offset,
    });

    return { items: items.map(to_review_public_view), total, limit, offset };
  }

  async find_admin_page(query: AdminReviewQueryDto) {
    const limit = query.limit ?? DEFAULT_PAGE_LIMIT;
    const offset = query.offset ?? 0;

    const { items, total } = await this.review_repository.find_admin_page({
      status: query.status,
      type: query.type,
      limit,
      offset,
    });

    return { items: items.map(to_review_admin_view), total, limit, offset };
  }

  async change_status(id: string, dto: UpdateReviewStatusDto) {
    await this.get_existing(id);
    return to_review_admin_view(
      await this.review_repository.update_status(id, dto.status),
    );
  }

  /** Удаление освобождает слот номера: следующий отзыв снова пройдёт лимит. */
  async remove(id: string): Promise<void> {
    await this.get_existing(id);
    await this.review_repository.delete(id);
  }

  private async get_existing(id: string): Promise<Review> {
    const review = await this.review_repository.find_by_id(id);
    if (!review) {
      throw new NotFoundException("отзыв не найден");
    }
    return review;
  }
}
