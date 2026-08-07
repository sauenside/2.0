import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  UseGuards,
} from "@nestjs/common";
import { AccessTokenGuard } from "@/shared/common/guards";
import { CategoryService } from "./category.service";
import { CreateCategoryDto } from "./dto/create-category.dto";
import { UpdateCategoryDto } from "./dto/update-category.dto";

/**
 * Админская часть: полное дерево (включая INACTIVE) и мутации.
 * Сегмент secret — просто путь, реальную защиту даёт AccessTokenGuard.
 */
@Controller("secret/categories")
@UseGuards(AccessTokenGuard)
export class CategoryAdminController {
  constructor(private readonly category_service: CategoryService) {}

  @Get()
  find_all() {
    return this.category_service.find_admin_tree();
  }

  @Get(":id")
  find_one(@Param("id") id: string) {
    return this.category_service.find_one(id);
  }

  @Post()
  create(@Body() dto: CreateCategoryDto) {
    return this.category_service.create(dto);
  }

  @Patch(":id")
  update(@Param("id") id: string, @Body() dto: UpdateCategoryDto) {
    return this.category_service.update(id, dto);
  }

  @Delete(":id")
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param("id") id: string): Promise<void> {
    return this.category_service.remove(id);
  }
}
