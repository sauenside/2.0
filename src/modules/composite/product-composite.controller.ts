import { Body, Controller, Get, Param, Put, UseGuards } from "@nestjs/common";
import { AccessTokenGuard } from "@/shared/common/guards";
import { CompositeService } from "./composite.service";
import { SetProductCompositesDto } from "./dto/set-product-composites.dto";

/**
 * Состав конкретного товара. Маршрут под /secret/products, но живёт
 * в composite-модуле — это про составы, а не про сам товар.
 */
@Controller("secret/products/:product_id/composites")
@UseGuards(AccessTokenGuard)
export class ProductCompositeController {
  constructor(private readonly composite_service: CompositeService) {}

  @Get()
  find_all(@Param("product_id") product_id: string) {
    return this.composite_service.find_product_composites(product_id);
  }

  @Put()
  set_all(
    @Param("product_id") product_id: string,
    @Body() dto: SetProductCompositesDto,
  ) {
    return this.composite_service.set_product_composites(product_id, dto);
  }
}
