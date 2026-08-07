import { Module } from "@nestjs/common";
import { CompositeModule } from "@/modules/composite/composite.module";
import { ProductModule } from "@/modules/product/product.module";
import { ModifierAdminController } from "./modifier-admin.controller";
import { ModifierRepository } from "./modifier.repository";
import { ModifierService } from "./modifier.service";
import { ProductModifierController } from "./product-modifier.controller";

@Module({
  imports: [ProductModule, CompositeModule],
  controllers: [ModifierAdminController, ProductModifierController],
  providers: [ModifierRepository, ModifierService],
  exports: [ModifierService],
})
export class ModifierModule {}
