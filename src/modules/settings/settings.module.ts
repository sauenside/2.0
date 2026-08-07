import { forwardRef, Module } from "@nestjs/common";
import { BranchModule } from "@/modules/branch/branch.module";
import { SettingsAdminController } from "./settings-admin.controller";
import { SettingsController } from "./settings.controller";
import { SettingsRepository } from "./settings.repository";
import { SettingsService } from "./settings.service";

@Module({
  // forwardRef: settings и branch зависят друг от друга (см. SettingsService).
  imports: [forwardRef(() => BranchModule)],
  controllers: [SettingsController, SettingsAdminController],
  providers: [SettingsRepository, SettingsService],
  exports: [SettingsService],
})
export class SettingsModule {}
