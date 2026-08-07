import { forwardRef, Module } from "@nestjs/common";
import { SettingsModule } from "@/modules/settings/settings.module";
import { PictureModule } from "@/modules/picture/picture.module";
import { BranchAdminController } from "./branch-admin.controller";
import { BranchController } from "./branch.controller";
import { BranchRepository } from "./branch.repository";
import { BranchService } from "./branch.service";

@Module({
  // forwardRef: branch и settings зависят друг от друга (см. BranchService).
  imports: [forwardRef(() => SettingsModule), PictureModule],
  controllers: [BranchController, BranchAdminController],
  providers: [BranchRepository, BranchService],
  exports: [BranchService],
})
export class BranchModule {}
