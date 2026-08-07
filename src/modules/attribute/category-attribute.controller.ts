import { Body, Controller, Get, Param, Put, UseGuards } from "@nestjs/common";
import { AccessTokenGuard } from "@/shared/common/guards";
import { AttributeService } from "./attribute.service";
import { SetCategoryAttributesDto } from "./dto/set-category-attributes.dto";

/**
 * Какие атрибуты применимы к категории. Маршрут висит под /secret/categories,
 * но живёт в модуле attribute — это про атрибуты, а не про дерево категорий.
 */
@Controller("secret/categories/:category_id/attributes")
@UseGuards(AccessTokenGuard)
export class CategoryAttributeController {
  constructor(private readonly attribute_service: AttributeService) {}

  @Get()
  find_all(@Param("category_id") category_id: string) {
    return this.attribute_service.find_category_attributes(category_id);
  }

  @Put()
  set_all(
    @Param("category_id") category_id: string,
    @Body() dto: SetCategoryAttributesDto,
  ) {
    return this.attribute_service.set_category_attributes(category_id, dto);
  }
}
