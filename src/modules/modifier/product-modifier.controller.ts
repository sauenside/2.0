import { Body, Controller, Get, Param, Put, UseGuards } from "@nestjs/common";
import { AccessTokenGuard } from "@/shared/common/guards";
import { SetProductModifiersDto } from "./dto/set-product-modifiers.dto";
import { ModifierService } from "./modifier.service";

/**
 * Какие модификаторы применимы к товару. Маршрут висит под /secret/products,
 * но живёт в modifier-модуле — это про модификаторы, а не про сам товар.
 */
@Controller("secret/products/:product_id/modifiers")
@UseGuards(AccessTokenGuard)
export class ProductModifierController {
  constructor(private readonly modifier_service: ModifierService) {}

  @Get()
  find_all(@Param("product_id") product_id: string) {
    return this.modifier_service.find_product_modifiers(product_id);
  }

  @Put()
  set_all(
    @Param("product_id") product_id: string,
    @Body() dto: SetProductModifiersDto,
  ) {
    return this.modifier_service.set_product_modifiers(product_id, dto);
  }
}
