import { Controller, Get, UseGuards } from "@nestjs/common";
import { AccessTokenGuard } from "@/shared/common/guards";
import { SouvenirService } from "./souvenir.service";

/** То же дерево, но со скрытыми элементами и без кэша. */
@Controller("secret/souvenir")
@UseGuards(AccessTokenGuard)
export class SouvenirAdminController {
  constructor(private readonly souvenir_service: SouvenirService) {}

  @Get()
  find_tree() {
    return this.souvenir_service.find_admin_tree();
  }
}
