import { Injectable } from "@nestjs/common";
import { nanoid } from "nanoid";
import { Language, Prisma, PrismaService, Status } from "@/shared/database/prisma";

const BRANCH_INCLUDE = {
  translations: true,
} satisfies Prisma.BranchInclude;

export type BranchWithTranslations = Prisma.BranchGetPayload<{
  include: typeof BRANCH_INCLUDE;
}>;

@Injectable()
export class BranchRepository {
  constructor(private readonly prisma: PrismaService) {}

  async find_many(statuses: Status[]): Promise<BranchWithTranslations[]> {
    return this.prisma.branch.findMany({
      where: { status: { in: statuses } },
      include: BRANCH_INCLUDE,
      orderBy: [{ sort_number: "asc" }, { created_at: "asc" }],
    });
  }

  async find_by_id(id: string): Promise<BranchWithTranslations | null> {
    return this.prisma.branch.findUnique({
      where: { id },
      include: BRANCH_INCLUDE,
    });
  }

  async create(
    data: Prisma.BranchCreateInput,
  ): Promise<BranchWithTranslations> {
    return this.prisma.branch.create({ data, include: BRANCH_INCLUDE });
  }

  async update(
    id: string,
    data: Prisma.BranchUpdateInput,
    translations?: {
      language: Language;
      name: string;
      description?: string;
      address: string;
    }[],
  ): Promise<BranchWithTranslations> {
    return this.prisma.$transaction(async (transaction) => {
      if (translations) {
        await transaction.branchTranslation.deleteMany({
          where: { branch_id: id },
        });
        await transaction.branchTranslation.createMany({
          data: translations.map((translation) => ({
            id: nanoid(),
            branch_id: id,
            language: translation.language,
            name: translation.name,
            description: translation.description,
            address: translation.address,
          })),
        });
      }

      return transaction.branch.update({
        where: { id },
        data,
        include: BRANCH_INCLUDE,
      });
    });
  }

  async delete(id: string): Promise<void> {
    await this.prisma.branch.delete({ where: { id } });
  }

  /** Для других модулей: проверить существование филиала, не читая его таблицу. */
  async exists(id: string): Promise<boolean> {
    const count = await this.prisma.branch.count({ where: { id } });
    return count > 0;
  }

  /** Филиал существует И виден клиенту (статус входит в переданные). */
  async exists_with_status(id: string, statuses: Status[]): Promise<boolean> {
    const count = await this.prisma.branch.count({
      where: { id, status: { in: statuses } },
    });
    return count > 0;
  }
}
