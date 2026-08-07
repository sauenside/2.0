import {
  BadRequestException,
  ConflictException,
  forwardRef,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { nanoid } from "nanoid";
import { Prisma, ServiceChargeType } from "@/shared/database/prisma";
import { ADMIN_STATUSES, PUBLIC_STATUSES } from "@/shared/common/constants";
import {
  assert_no_duplicates,
  assert_unique_languages,
} from "@/shared/common/validators";
import { SettingsService } from "@/modules/settings/settings.service";
import { PictureService } from "@/modules/picture/picture.service";
import { to_branch_view } from "./branch.mapper";
import {
  BranchRepository,
  BranchWithTranslations,
} from "./branch.repository";
import { CreateBranchDto } from "./dto/create-branch.dto";
import { ScheduleEntryDto } from "./dto/schedule.dto";
import { SocialNetworkDto } from "./dto/social-network.dto";
import { UpdateBranchDto } from "./dto/update-branch.dto";

@Injectable()
export class BranchService {
  constructor(
    private readonly branch_repository: BranchRepository,
    // Взаимная зависимость с settings разорвана forwardRef (см. SettingsService).
    @Inject(forwardRef(() => SettingsService))
    private readonly settings_service: SettingsService,
    private readonly picture_service: PictureService,
  ) {}

  /** Для других модулей: проверить существование филиала, не читая его таблицу. */
  async exists(id: string): Promise<boolean> {
    return this.branch_repository.exists(id);
  }

  /**
   * Для SettingsService: виден ли филиал клиенту. Публичные настройки не должны
   * ссылаться на скрытый (INACTIVE) филиал — фронт получил бы id, которого нет
   * в списке /branches.
   */
  async is_public(id: string): Promise<boolean> {
    return this.branch_repository.exists_with_status(id, PUBLIC_STATUSES);
  }

  async find_public_all() {
    const branches = await this.branch_repository.find_many(PUBLIC_STATUSES);
    return branches.map((branch) => to_branch_view(branch, this.picture_service));
  }

  async find_admin_all() {
    const branches = await this.branch_repository.find_many(ADMIN_STATUSES);
    return branches.map((branch) => to_branch_view(branch, this.picture_service));
  }

  async find_one(id: string) {
    return to_branch_view(await this.get_existing(id), this.picture_service);
  }

  async create(dto: CreateBranchDto) {
    assert_unique_languages(dto.translations);
    this.assert_schedule_valid(dto.schedule);
    this.assert_social_networks_valid(dto.social_networks);
    this.assert_contacts_unique(dto.phones, dto.emails);
    this.assert_service_charge_valid(
      dto.service_charge_type,
      dto.service_charge_value,
    );

    const created = await this.branch_repository.create({
      id: nanoid(),
      logo: dto.logo,
      banner: dto.banner ?? [],
      phones: dto.phones ?? [],
      emails: dto.emails ?? [],
      social_networks: this.to_json_networks(dto.social_networks) ?? Prisma.JsonNull,
      schedule: this.to_json_schedule(dto.schedule) ?? Prisma.JsonNull,
      service_charge_type: dto.service_charge_type,
      service_charge_value:
        dto.service_charge_value !== undefined
          ? new Prisma.Decimal(dto.service_charge_value)
          : null,
      status: dto.status,
      sort_number: dto.sort_number,
      translations: {
        create: dto.translations.map((translation) => ({
          id: nanoid(),
          language: translation.language,
          name: translation.name,
          description: translation.description,
          address: translation.address,
        })),
      },
    });

    return to_branch_view(created, this.picture_service);
  }

  async update(id: string, dto: UpdateBranchDto) {
    const existing = await this.get_existing(id);

    if (dto.translations) {
      assert_unique_languages(dto.translations);
    }

    this.assert_schedule_valid(dto.schedule);
    this.assert_social_networks_valid(dto.social_networks);
    this.assert_contacts_unique(dto.phones, dto.emails);

    // Сбор задаётся парой, поэтому проверяем итоговое состояние:
    // одно поле может прийти в запросе, второе остаться прежним.
    this.assert_service_charge_valid(
      dto.service_charge_type ?? existing.service_charge_type ?? undefined,
      dto.service_charge_value ??
        (existing.service_charge_value === null
          ? undefined
          : Number(existing.service_charge_value)),
    );

    const updated = await this.branch_repository.update(
      id,
      {
        logo: dto.logo,
        banner: dto.banner,
        phones: dto.phones,
        emails: dto.emails,
        social_networks: this.to_json_networks(dto.social_networks),
        schedule: this.to_json_schedule(dto.schedule),
        service_charge_type: dto.service_charge_type,
        service_charge_value:
          dto.service_charge_value !== undefined
            ? new Prisma.Decimal(dto.service_charge_value)
            : undefined,
        status: dto.status,
        sort_number: dto.sort_number,
      },
      dto.translations,
    );

    // Заменённые логотип и баннеры чистим из Cloudflare.
    await this.picture_service.delete_replaced(
      existing.logo,
      existing.banner,
      dto.logo,
      dto.banner,
    );

    return to_branch_view(updated, this.picture_service);
  }

  async remove(id: string): Promise<void> {
    const existing = await this.get_existing(id);

    // В схеме связь с настройками стоит на SetNull: без этой проверки
    // удаление молча обнулило бы филиал по умолчанию. Спрашиваем владельца
    // настроек, а не читаем чужую таблицу.
    if (await this.settings_service.is_default_branch(id)) {
      throw new ConflictException(
        "нельзя удалить филиал: он выбран по умолчанию в настройках",
      );
    }

    await this.branch_repository.delete(id);
    await this.picture_service.delete_many([existing.logo, ...existing.banner]);
  }

  /**
   * Prisma не принимает экземпляры DTO-классов в Json-поля, нужен plain object.
   * Заодно раскладываем поля вручную: в базу уедет ровно то, что мы знаем,
   * без случайного мусора из тела запроса.
   */
  private to_json_schedule(
    schedule?: ScheduleEntryDto[],
  ): Prisma.InputJsonValue | undefined {
    return schedule?.map((entry) => ({
      day: entry.day,
      opens_at: entry.opens_at,
      closes_at: entry.closes_at,
    })) as Prisma.InputJsonValue | undefined;
  }

  private to_json_networks(
    networks?: SocialNetworkDto[],
  ): Prisma.InputJsonValue | undefined {
    return networks?.map((network) => ({
      type: network.type,
      url: network.url,
    })) as Prisma.InputJsonValue | undefined;
  }

  private async get_existing(id: string): Promise<BranchWithTranslations> {
    const branch = await this.branch_repository.find_by_id(id);
    if (!branch) {
      throw new NotFoundException("филиал не найден");
    }
    return branch;
  }

  /** День недели не может встречаться дважды — иначе непонятно, какой график верный. */
  private assert_schedule_valid(schedule?: ScheduleEntryDto[]): void {
    if (!schedule) {
      return;
    }
    assert_no_duplicates(
      schedule.map((entry) => entry.day),
      "день недели не должен повторяться в расписании",
    );
  }

  private assert_social_networks_valid(networks?: SocialNetworkDto[]): void {
    if (!networks) {
      return;
    }
    assert_no_duplicates(
      networks.map((network) => network.type),
      "соцсеть не должна повторяться",
    );
  }

  private assert_contacts_unique(phones?: string[], emails?: string[]): void {
    if (phones) {
      assert_no_duplicates(phones, "телефоны не должны повторяться");
    }
    if (emails) {
      assert_no_duplicates(emails, "адреса почты не должны повторяться");
    }
  }

  /** Зеркалит branch_service_charge_check из базы. */
  private assert_service_charge_valid(
    type?: ServiceChargeType,
    value?: number,
  ): void {
    const has_type = type !== undefined && type !== null;
    const has_value = value !== undefined && value !== null;

    if (has_type !== has_value) {
      throw new BadRequestException(
        "тип и значение сервисного сбора задаются вместе",
      );
    }

    if (
      has_value &&
      type === ServiceChargeType.PERCENTAGE &&
      (value as number) > 100
    ) {
      throw new BadRequestException(
        "процент сервисного сбора не может быть больше 100",
      );
    }
  }
}
