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
import { CompositeService } from "./composite.service";
import { CreateCompositeDto } from "./dto/create-composite.dto";
import { UpdateCompositeDto } from "./dto/update-composite.dto";

/**
 * Составы нужны админке; клиент видит их внутри карточки товара
 * и в опциях модификаторов.
 */
@Controller("secret/composites")
@UseGuards(AccessTokenGuard)
export class CompositeAdminController {
  constructor(private readonly composite_service: CompositeService) {}

  @Get()
  find_all() {
    return this.composite_service.find_all();
  }

  @Get(":id")
  find_one(@Param("id") id: string) {
    return this.composite_service.find_one(id);
  }

  @Post()
  create(@Body() dto: CreateCompositeDto) {
    return this.composite_service.create(dto);
  }

  @Patch(":id")
  update(@Param("id") id: string, @Body() dto: UpdateCompositeDto) {
    return this.composite_service.update(id, dto);
  }

  @Delete(":id")
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param("id") id: string): Promise<void> {
    return this.composite_service.remove(id);
  }
}
