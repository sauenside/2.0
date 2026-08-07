import { Module } from "@nestjs/common";
import { ProductModule } from "@/modules/product/product.module";
import { ProductPromotionController } from "./product-promotion.controller";
import { PromotionAdminController } from "./promotion-admin.controller";
import { PromotionRepository } from "./promotion.repository";
import { PromotionService } from "./promotion.service";
import { VariantPromotionController } from "./variant-promotion.controller";

@Module({
  imports: [ProductModule],
  controllers: [
    PromotionAdminController,
    ProductPromotionController,
    VariantPromotionController,
  ],
  providers: [PromotionRepository, PromotionService],
  exports: [PromotionService],
})
export class PromotionModule {}
