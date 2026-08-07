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
import { AttributeService } from "./attribute.service";
import { CreateAttributeOptionDto, UpdateAttributeOptionDto } from "./dto/attribute-option.dto";
import { CreateAttributeDto } from "./dto/create-attribute.dto";
import { UpdateAttributeDto } from "./dto/update-attribute.dto";

/**
 * Атрибуты нужны только админке: клиент видит их значения внутри карточки
 * товара, отдельного публичного списка нет.
 */
@Controller("secret/attributes")
@UseGuards(AccessTokenGuard)
export class AttributeAdminController {
  constructor(private readonly attribute_service: AttributeService) {}

  @Get()
  find_all() {
    return this.attribute_service.find_all();
  }

  @Get(":id")
  find_one(@Param("id") id: string) {
    return this.attribute_service.find_one(id);
  }

  @Post()
  create(@Body() dto: CreateAttributeDto) {
    return this.attribute_service.create(dto);
  }

  @Patch(":id")
  update(@Param("id") id: string, @Body() dto: UpdateAttributeDto) {
    return this.attribute_service.update(id, dto);
  }

  @Delete(":id")
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param("id") id: string): Promise<void> {
    return this.attribute_service.remove(id);
  }

  @Post(":id/options")
  create_option(
    @Param("id") id: string,
    @Body() dto: CreateAttributeOptionDto,
  ) {
    return this.attribute_service.create_option(id, dto);
  }

  @Patch(":id/options/:option_id")
  update_option(
    @Param("id") id: string,
    @Param("option_id") option_id: string,
    @Body() dto: UpdateAttributeOptionDto,
  ) {
    return this.attribute_service.update_option(id, option_id, dto);
  }

  @Delete(":id/options/:option_id")
  @HttpCode(HttpStatus.NO_CONTENT)
  remove_option(
    @Param("id") id: string,
    @Param("option_id") option_id: string,
  ): Promise<void> {
    return this.attribute_service.remove_option(id, option_id);
  }
}
