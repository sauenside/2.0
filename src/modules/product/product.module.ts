import { Module } from "@nestjs/common";
import { AttributeModule } from "@/modules/attribute/attribute.module";
import { CategoryModule } from "@/modules/category/category.module";
import { PictureModule } from "@/modules/picture/picture.module";
import { AttributeValueValidator } from "./attribute-value.validator";
import { ProductAdminController } from "./product-admin.controller";
import { ProductController } from "./product.controller";
import { ProductRepository } from "./product.repository";
import { ProductService } from "./product.service";
import { VariantRepository } from "./variant/variant.repository";
import { VariantService } from "./variant/variant.service";

@Module({
  imports: [AttributeModule, CategoryModule, PictureModule],
  controllers: [ProductController, ProductAdminController],
  providers: [
    ProductRepository,
    ProductService,
    VariantRepository,
    VariantService,
    AttributeValueValidator,
  ],
  exports: [ProductService],
})
export class ProductModule {}
