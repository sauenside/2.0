import { Module } from "@nestjs/common";
import { CategoryModule } from "@/modules/category/category.module";
import { AttributeAdminController } from "./attribute-admin.controller";
import { AttributeRepository } from "./attribute.repository";
import { AttributeService } from "./attribute.service";
import { CategoryAttributeController } from "./category-attribute.controller";

@Module({
  imports: [CategoryModule],
  controllers: [AttributeAdminController, CategoryAttributeController],
  providers: [AttributeRepository, AttributeService],
  exports: [AttributeService],
})
export class AttributeModule {}
