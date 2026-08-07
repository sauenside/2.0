import { Module } from "@nestjs/common";
import { PictureModule } from "@/modules/picture/picture.module";
import { CategoryAdminController } from "./category-admin.controller";
import { CategoryController } from "./category.controller";
import { CategoryRepository } from "./category.repository";
import { CategoryService } from "./category.service";

@Module({
  imports: [PictureModule],
  controllers: [CategoryController, CategoryAdminController],
  providers: [CategoryRepository, CategoryService],
  exports: [CategoryService],
})
export class CategoryModule {}
