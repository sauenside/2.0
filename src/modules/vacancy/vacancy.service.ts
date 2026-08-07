import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { nanoid } from "nanoid";
import { Prisma, Status } from "@/shared/database/prisma";
import { ADMIN_STATUSES, PUBLIC_STATUSES } from "@/shared/common/constants";
import { DEFAULT_PAGE_LIMIT, PaginationQueryDto } from "@/shared/common/dto";
import { assert_unique_languages } from "@/shared/common/validators";
import { CreateVacancyDto } from "./dto/create-vacancy.dto";
import { UpdateVacancyDto } from "./dto/update-vacancy.dto";
import { to_vacancy_view } from "./vacancy.mapper";
import {
  VacancyRepository,
  VacancyWithTranslations,
} from "./vacancy.repository";

@Injectable()
export class VacancyService {
  constructor(private readonly vacancy_repository: VacancyRepository) {}

  async find_public_page(query: PaginationQueryDto) {
    return this.find_page(query, PUBLIC_STATUSES);
  }

  async find_admin_page(query: PaginationQueryDto) {
    return this.find_page(query, ADMIN_STATUSES);
  }

  async find_one(id: string) {
    return to_vacancy_view(await this.get_existing(id));
  }

  async create(dto: CreateVacancyDto) {
    assert_unique_languages(dto.translations);
    this.assert_salary_valid(dto.salary_from, dto.salary_to);

    const created = await this.vacancy_repository.create({
      id: nanoid(),
      phone_number: dto.phone_number,
      status: dto.status,
      sort_number: dto.sort_number,
      salary_from: this.to_decimal(dto.salary_from),
      salary_to: this.to_decimal(dto.salary_to),
      translations: {
        create: dto.translations.map((translation) => ({
          id: nanoid(),
          language: translation.language,
          title: translation.title,
          description: translation.description,
        })),
      },
    });

    return to_vacancy_view(created);
  }

  async update(id: string, dto: UpdateVacancyDto) {
    const existing = await this.get_existing(id);

    if (dto.translations) {
      assert_unique_languages(dto.translations);
    }

    // Проверяем итоговое состояние: одна граница может прийти в запросе,
    // а вторая остаться прежней.
    this.assert_salary_valid(
      dto.salary_from ??
        (existing.salary_from === null ? undefined : Number(existing.salary_from)),
      dto.salary_to ??
        (existing.salary_to === null ? undefined : Number(existing.salary_to)),
    );

    const updated = await this.vacancy_repository.update(
      id,
      {
        phone_number: dto.phone_number,
        status: dto.status,
        sort_number: dto.sort_number,
        salary_from:
          dto.salary_from !== undefined
            ? this.to_decimal(dto.salary_from)
            : undefined,
        salary_to:
          dto.salary_to !== undefined
            ? this.to_decimal(dto.salary_to)
            : undefined,
      },
      dto.translations,
    );

    return to_vacancy_view(updated);
  }

  /** На вакансию никто не ссылается, поэтому удаление свободное. */
  async remove(id: string): Promise<void> {
    await this.get_existing(id);
    await this.vacancy_repository.delete(id);
  }

  private async find_page(query: PaginationQueryDto, statuses: Status[]) {
    const limit = query.limit ?? DEFAULT_PAGE_LIMIT;
    const offset = query.offset ?? 0;

    const { items, total } = await this.vacancy_repository.find_page({
      statuses,
      limit,
      offset,
    });

    return { items: items.map(to_vacancy_view), total, limit, offset };
  }

  private async get_existing(id: string): Promise<VacancyWithTranslations> {
    const vacancy = await this.vacancy_repository.find_by_id(id);
    if (!vacancy) {
      throw new NotFoundException("вакансия не найдена");
    }
    return vacancy;
  }

  /**
   * Зеркалит vacancy_salary_check из базы. Сравнение включается только когда
   * заполнены обе границы: «от 200 000» и «до 300 000» одинаково легальны.
   */
  private assert_salary_valid(from?: number, to?: number): void {
    if (from !== undefined && to !== undefined && from > to) {
      throw new BadRequestException(
        "salary_from не может быть больше salary_to",
      );
    }
  }

  private to_decimal(value?: number): Prisma.Decimal | null {
    return value === undefined ? null : new Prisma.Decimal(value);
  }
}
