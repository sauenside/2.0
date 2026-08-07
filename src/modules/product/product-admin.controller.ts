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
  Put,
  UseGuards,
} from "@nestjs/common";
import { AccessTokenGuard } from "@/shared/common/guards";
import { CreateProductDto } from "./dto/create-product.dto";
import { GenerateVariantsDto } from "./dto/generate-variants.dto";
import { SetRecommendationsDto, UpdateProductDto } from "./dto/update-product.dto";
import { CreateVariantDto, UpdateVariantDto } from "./dto/variant.dto";
import { ProductService } from "./product.service";
import { VariantService } from "./variant/variant.service";

@Controller("secret/products")
@UseGuards(AccessTokenGuard)
export class ProductAdminController {
  constructor(
    private readonly product_service: ProductService,
    private readonly variant_service: VariantService,
  ) {}

  @Get()
  find_all() {
    return this.product_service.find_admin_all();
  }

  @Get(":id")
  find_one(@Param("id") id: string) {
    return this.product_service.find_admin_one(id);
  }

  @Post()
  create(@Body() dto: CreateProductDto) {
    return this.product_service.create(dto);
  }

  @Patch(":id")
  update(@Param("id") id: string, @Body() dto: UpdateProductDto) {
    return this.product_service.update(id, dto);
  }

  @Delete(":id")
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param("id") id: string): Promise<void> {
    return this.product_service.remove(id);
  }

  @Put(":id/recommendations")
  set_recommendations(
    @Param("id") id: string,
    @Body() dto: SetRecommendationsDto,
  ) {
    return this.product_service.set_recommendations(id, dto);
  }

  @Post(":id/variants")
  create_variant(@Param("id") id: string, @Body() dto: CreateVariantDto) {
    return this.variant_service.create(id, dto);
  }

  /** Генерация вариантов-заготовок по осям (цвет × размер). */
  @Post(":id/variants/generate")
  async generate_variants(
    @Param("id") id: string,
    @Body() dto: GenerateVariantsDto,
  ) {
    await this.variant_service.generate(id, dto);
    return this.product_service.find_admin_one(id);
  }

  @Patch(":id/variants/:variant_id")
  update_variant(
    @Param("id") id: string,
    @Param("variant_id") variant_id: string,
    @Body() dto: UpdateVariantDto,
  ) {
    return this.variant_service.update(id, variant_id, dto);
  }

  @Delete(":id/variants/:variant_id")
  @HttpCode(HttpStatus.NO_CONTENT)
  remove_variant(
    @Param("id") id: string,
    @Param("variant_id") variant_id: string,
  ): Promise<void> {
    return this.variant_service.remove(id, variant_id);
  }
}
