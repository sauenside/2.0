import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Put,
  UseGuards,
} from "@nestjs/common";
import { AccessTokenGuard } from "@/shared/common/guards";
import { SetPromotionDto } from "./dto/set-promotion.dto";
import { PromotionService } from "./promotion.service";

/**
 * Акция товара. Единственное число в пути не случайно: акция всегда одна,
 * это гарантирует уникальный индекс product_promotion_single.
 */
@Controller("secret/products/:product_id/promotion")
@UseGuards(AccessTokenGuard)
export class ProductPromotionController {
  constructor(private readonly promotion_service: PromotionService) {}

  @Get()
  find(@Param("product_id") product_id: string) {
    return this.promotion_service.find_product_promotion(product_id);
  }

  @Put()
  set(
    @Param("product_id") product_id: string,
    @Body() dto: SetPromotionDto,
  ) {
    return this.promotion_service.set_product_promotion(product_id, dto);
  }

  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  clear(@Param("product_id") product_id: string): Promise<void> {
    return this.promotion_service.clear_product_promotion(product_id);
  }
}
