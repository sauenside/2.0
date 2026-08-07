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
import { CreatePromotionDto } from "./dto/create-promotion.dto";
import { UpdatePromotionDto } from "./dto/update-promotion.dto";
import { PromotionService } from "./promotion.service";

@Controller("secret/promotions")
@UseGuards(AccessTokenGuard)
export class PromotionAdminController {
  constructor(private readonly promotion_service: PromotionService) {}

  @Get()
  find_all() {
    return this.promotion_service.find_all();
  }

  @Get(":id")
  find_one(@Param("id") id: string) {
    return this.promotion_service.find_one(id);
  }

  @Post()
  create(@Body() dto: CreatePromotionDto) {
    return this.promotion_service.create(dto);
  }

  @Patch(":id")
  update(@Param("id") id: string, @Body() dto: UpdatePromotionDto) {
    return this.promotion_service.update(id, dto);
  }

  @Delete(":id")
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param("id") id: string): Promise<void> {
    return this.promotion_service.remove(id);
  }
}
