import { Injectable } from "@nestjs/common";
import { Prisma, PrismaService, Settings } from "@/shared/database/prisma";

/** Настройки — единственная строка с фиксированным id (см. settings_singleton_check). */
const SINGLETON_ID = "singleton";

@Injectable()
export class SettingsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Возвращает строку настроек, создавая её при первом обращении.
   * Так публичный GET и админский PATCH никогда не упираются в 404:
   * дефолты берутся из схемы.
   */
  async get_or_create(): Promise<Settings> {
    return this.prisma.settings.upsert({
      where: { id: SINGLETON_ID },
      update: {},
      create: { id: SINGLETON_ID },
    });
  }

  async update(data: Prisma.SettingsUpdateInput): Promise<Settings> {
    return this.prisma.settings.update({
      where: { id: SINGLETON_ID },
      data,
    });
  }

  /** Сколько настроек ссылается на филиал как на дефолтный (0 или 1). */
  async count_default_branch(branch_id: string): Promise<number> {
    return this.prisma.settings.count({
      where: { default_branch_id: branch_id },
    });
  }
}
