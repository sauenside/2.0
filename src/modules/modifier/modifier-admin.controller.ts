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
import { CreateModifierDto } from "./dto/create-modifier.dto";
import { CreateModifierOptionDto, UpdateModifierOptionDto } from "./dto/modifier-option.dto";
import { UpdateModifierDto } from "./dto/update-modifier.dto";
import { ModifierService } from "./modifier.service";

/**
 * Модификаторы нужны админке; клиент видит их внутри карточки товара.
 */
@Controller("secret/modifiers")
@UseGuards(AccessTokenGuard)
export class ModifierAdminController {
  constructor(private readonly modifier_service: ModifierService) {}

  @Get()
  find_all() {
    return this.modifier_service.find_all();
  }

  @Get(":id")
  find_one(@Param("id") id: string) {
    return this.modifier_service.find_one(id);
  }

  @Post()
  create(@Body() dto: CreateModifierDto) {
    return this.modifier_service.create(dto);
  }

  @Patch(":id")
  update(@Param("id") id: string, @Body() dto: UpdateModifierDto) {
    return this.modifier_service.update(id, dto);
  }

  @Delete(":id")
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param("id") id: string): Promise<void> {
    return this.modifier_service.remove(id);
  }

  @Post(":id/options")
  create_option(
    @Param("id") id: string,
    @Body() dto: CreateModifierOptionDto,
  ) {
    return this.modifier_service.create_option(id, dto);
  }

  @Patch(":id/options/:option_id")
  update_option(
    @Param("id") id: string,
    @Param("option_id") option_id: string,
    @Body() dto: UpdateModifierOptionDto,
  ) {
    return this.modifier_service.update_option(id, option_id, dto);
  }

  @Delete(":id/options/:option_id")
  @HttpCode(HttpStatus.NO_CONTENT)
  remove_option(
    @Param("id") id: string,
    @Param("option_id") option_id: string,
  ): Promise<void> {
    return this.modifier_service.remove_option(id, option_id);
  }
}
