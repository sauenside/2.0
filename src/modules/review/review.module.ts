import { Module } from "@nestjs/common";
import { SettingsModule } from "@/modules/settings/settings.module";
import { ReviewAdminController } from "./review-admin.controller";
import { ReviewController } from "./review.controller";
import { ReviewRepository } from "./review.repository";
import { ReviewService } from "./review.service";

@Module({
  imports: [SettingsModule],
  controllers: [ReviewController, ReviewAdminController],
  providers: [ReviewRepository, ReviewService],
  exports: [ReviewService],
})
export class ReviewModule {}
