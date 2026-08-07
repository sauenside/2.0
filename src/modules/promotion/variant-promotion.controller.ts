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

@Controller("secret/products/:product_id/variants/:variant_id/promotion")
@UseGuards(AccessTokenGuard)
export class VariantPromotionController {
  constructor(private readonly promotion_service: PromotionService) {}

  @Get()
  find(
    @Param("product_id") product_id: string,
    @Param("variant_id") variant_id: string,
  ) {
    return this.promotion_service.find_variant_promotion(product_id, variant_id);
  }

  @Put()
  set(
    @Param("product_id") product_id: string,
    @Param("variant_id") variant_id: string,
    @Body() dto: SetPromotionDto,
  ) {
    return this.promotion_service.set_variant_promotion(
      product_id,
      variant_id,
      dto,
    );
  }

  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  clear(
    @Param("product_id") product_id: string,
    @Param("variant_id") variant_id: string,
  ): Promise<void> {
    return this.promotion_service.clear_variant_promotion(
      product_id,
      variant_id,
    );
  }
}
