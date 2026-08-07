import type { PictureUrlBuilder } from "@/modules/picture/picture.types";
import { ScheduleEntryDto } from "./dto/schedule.dto";
import { SocialNetworkDto } from "./dto/social-network.dto";
import { BranchWithTranslations } from "./branch.repository";

/**
 * Json из Prisma приходит как JsonValue. Форму мы гарантируем на записи
 * (DTO валидирует), поэтому на чтении просто приводим к известному типу.
 */
function to_schedule(value: unknown): ScheduleEntryDto[] {
  return Array.isArray(value) ? (value as ScheduleEntryDto[]) : [];
}

function to_social_networks(value: unknown): SocialNetworkDto[] {
  return Array.isArray(value) ? (value as SocialNetworkDto[]) : [];
}

export function to_branch_view(
  branch: BranchWithTranslations,
  pictures: PictureUrlBuilder,
) {
  return {
    id: branch.id,
    logo: pictures.to_picture(branch.logo),
    banner: pictures.to_gallery(branch.banner),
    phones: branch.phones,
    emails: branch.emails,
    social_networks: to_social_networks(branch.social_networks),
    schedule: to_schedule(branch.schedule),
    service_charge_type: branch.service_charge_type,
    service_charge_value:
      branch.service_charge_value === null
        ? null
        : Number(branch.service_charge_value),
    status: branch.status,
    sort_number: branch.sort_number,
    translations: branch.translations.map((translation) => ({
      language: translation.language,
      name: translation.name,
      description: translation.description,
      address: translation.address,
    })),
  };
}
