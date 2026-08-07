import { Controller, Get } from "@nestjs/common";
import { CategoryService } from "./category.service";

/**
 * Публичная витрина: дерево видимых категорий (ACTIVE и UNAVAILABLE).
 * Без авторизации — клиенты анонимны.
 */
@Controller("categories")
export class CategoryController {
  constructor(private readonly category_service: CategoryService) {}

  @Get()
  find_all() {
    return this.category_service.find_public_tree();
  }
}
