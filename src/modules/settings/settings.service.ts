import {
  BadRequestException,
  forwardRef,
  Inject,
  Injectable,
} from "@nestjs/common";
import { Prisma } from "@/shared/database/prisma";
import { BranchService } from "@/modules/branch/branch.service";
import {
  to_settings_admin_view,
  to_settings_public_view,
} from "./settings.mapper";
import { SettingsRepository } from "./settings.repository";
import { UpdateSettingsDto } from "./dto/update-settings.dto";

@Injectable()
export class SettingsService {
  constructor(
    private readonly settings_repository: SettingsRepository,
    // Взаимная зависимость с branch: настройки проверяют существование филиала,
    // а филиал при удалении спрашивает настройки. Цикл разорван forwardRef.
    @Inject(forwardRef(() => BranchService))
    private readonly branch_service: BranchService,
  ) {}

  async get_public() {
    const settings = await this.settings_repository.get_or_create();

    // Скрытый (INACTIVE) филиал по умолчанию не выдаём наружу: иначе фронт
    // получит id филиала, которого нет в публичном /branches.
    const default_branch_id =
      settings.default_branch_id &&
      (await this.branch_service.is_public(settings.default_branch_id))
        ? settings.default_branch_id
        : null;

    return to_settings_public_view({ ...settings, default_branch_id });
  }

  async get_admin() {
    return to_settings_admin_view(await this.settings_repository.get_or_create());
  }

  async update(dto: UpdateSettingsDto) {
    const default_branch = await this.resolve_default_branch(
      dto.default_branch_id,
    );

    // Гарантируем существование строки перед update — иначе первый же PATCH
    // на чистой базе упал бы на отсутствующей записи.
    await this.settings_repository.get_or_create();

    const data: Prisma.SettingsUpdateInput = {
      default_language: dto.default_language,
      reviews_enabled: dto.reviews_enabled,
      review_limit_per_phone: dto.review_limit_per_phone,
      ...(default_branch !== undefined ? { default_branch } : {}),
    };

    return to_settings_admin_view(await this.settings_repository.update(data));
  }

  /** Для BranchService: филиал выбран по умолчанию, удалять его нельзя. */
  async is_default_branch(branch_id: string): Promise<boolean> {
    return (await this.settings_repository.count_default_branch(branch_id)) > 0;
  }

  /** Для ReviewService: показывать ли публичный блок отзывов. */
  async is_reviews_enabled(): Promise<boolean> {
    return (await this.settings_repository.get_or_create()).reviews_enabled;
  }

  /** Для ReviewService: сколько отзывов разрешено на один номер. */
  async get_review_limit_per_phone(): Promise<number> {
    return (await this.settings_repository.get_or_create()).review_limit_per_phone;
  }

  /**
   * Переводит default_branch_id из DTO в операцию над связью:
   * строка — привязка (с проверкой существования), null — очистка,
   * отсутствие — не трогаем.
   */
  private async resolve_default_branch(
    branch_id?: string | null,
  ): Promise<Prisma.SettingsUpdateInput["default_branch"] | undefined> {
    if (branch_id === undefined) {
      return undefined;
    }

    if (branch_id === null) {
      return { disconnect: true };
    }

    if (!(await this.branch_service.exists(branch_id))) {
      throw new BadRequestException("филиал не найден");
    }
    return { connect: { id: branch_id } };
  }
}
