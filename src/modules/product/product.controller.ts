import { Controller, Get, Param } from "@nestjs/common";
import { ProductService } from "./product.service";

/**
 * Публично отдаётся только карточка одного товара — список товаров клиент
 * получает из витрины (souvenir), а не отсюда.
 */
@Controller("products")
export class ProductController {
  constructor(private readonly product_service: ProductService) {}

  @Get(":id")
  find_one(@Param("id") id: string) {
    return this.product_service.find_public_one(id);
  }
}
