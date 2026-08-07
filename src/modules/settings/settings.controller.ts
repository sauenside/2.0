import { Controller, Get } from "@nestjs/common";
import { SettingsService } from "./settings.service";

/**
 * Публичные настройки витрины: язык по умолчанию, филиал по умолчанию
 * и включён ли блок отзывов. Всё остальное — только админке.
 */
@Controller("settings")
export class SettingsController {
  constructor(private readonly settings_service: SettingsService) {}

  @Get()
  get() {
    return this.settings_service.get_public();
  }
}
