import { Module } from "@nestjs/common";
import { ProductModule } from "@/modules/product/product.module";
import { CompositeAdminController } from "./composite-admin.controller";
import { CompositeRepository } from "./composite.repository";
import { CompositeService } from "./composite.service";
import { ProductCompositeController } from "./product-composite.controller";

@Module({
  imports: [ProductModule],
  controllers: [CompositeAdminController, ProductCompositeController],
  providers: [CompositeRepository, CompositeService],
  exports: [CompositeService],
})
export class CompositeModule {}
