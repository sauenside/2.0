import { Injectable } from "@nestjs/common";
import { nanoid } from "nanoid";
import { Language, Prisma, PrismaService, Status } from "@/shared/database/prisma";

const VACANCY_INCLUDE = {
  translations: true,
} satisfies Prisma.VacancyInclude;

export type VacancyWithTranslations = Prisma.VacancyGetPayload<{
  include: typeof VACANCY_INCLUDE;
}>;

@Injectable()
export class VacancyRepository {
  constructor(private readonly prisma: PrismaService) {}

  async find_page(params: {
    statuses: Status[];
    limit: number;
    offset: number;
  }): Promise<{ items: VacancyWithTranslations[]; total: number }> {
    const where: Prisma.VacancyWhereInput = {
      status: { in: params.statuses },
    };

    const [items, total] = await Promise.all([
      this.prisma.vacancy.findMany({
        where,
        include: VACANCY_INCLUDE,
        orderBy: [{ sort_number: "asc" }, { created_at: "desc" }],
        take: params.limit,
        skip: params.offset,
      }),
      this.prisma.vacancy.count({ where }),
    ]);

    return { items, total };
  }

  async find_by_id(id: string): Promise<VacancyWithTranslations | null> {
    return this.prisma.vacancy.findUnique({
      where: { id },
      include: VACANCY_INCLUDE,
    });
  }

  async create(
    data: Prisma.VacancyCreateInput,
  ): Promise<VacancyWithTranslations> {
    return this.prisma.vacancy.create({ data, include: VACANCY_INCLUDE });
  }

  async update(
    id: string,
    data: Prisma.VacancyUpdateInput,
    translations?: { language: Language; title: string; description: string }[],
  ): Promise<VacancyWithTranslations> {
    return this.prisma.$transaction(async (transaction) => {
      if (translations) {
        await transaction.vacancyTranslation.deleteMany({
          where: { vacancy_id: id },
        });
        await transaction.vacancyTranslation.createMany({
          data: translations.map((translation) => ({
            id: nanoid(),
            vacancy_id: id,
            language: translation.language,
            title: translation.title,
            description: translation.description,
          })),
        });
      }

      return transaction.vacancy.update({
        where: { id },
        data,
        include: VACANCY_INCLUDE,
      });
    });
  }

  async delete(id: string): Promise<void> {
    await this.prisma.vacancy.delete({ where: { id } });
  }
}
