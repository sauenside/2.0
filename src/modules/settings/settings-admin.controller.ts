import { Body, Controller, Get, Patch, UseGuards } from "@nestjs/common";
import { AccessTokenGuard } from "@/shared/common/guards";
import { SettingsService } from "./settings.service";
import { UpdateSettingsDto } from "./dto/update-settings.dto";

@Controller("secret/settings")
@UseGuards(AccessTokenGuard)
export class SettingsAdminController {
  constructor(private readonly settings_service: SettingsService) {}

  @Get()
  get() {
    return this.settings_service.get_admin();
  }

  @Patch()
  update(@Body() dto: UpdateSettingsDto) {
    return this.settings_service.update(dto);
  }
}
