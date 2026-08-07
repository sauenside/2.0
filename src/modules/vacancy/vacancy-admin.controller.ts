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
  Query,
  UseGuards,
} from "@nestjs/common";
import { AccessTokenGuard } from "@/shared/common/guards";
import { PaginationQueryDto } from "@/shared/common/dto";
import { CreateVacancyDto } from "./dto/create-vacancy.dto";
import { UpdateVacancyDto } from "./dto/update-vacancy.dto";
import { VacancyService } from "./vacancy.service";

@Controller("secret/vacancies")
@UseGuards(AccessTokenGuard)
export class VacancyAdminController {
  constructor(private readonly vacancy_service: VacancyService) {}

  @Get()
  find_all(@Query() query: PaginationQueryDto) {
    return this.vacancy_service.find_admin_page(query);
  }

  /** Публичной карточки нет, но форме редактирования она нужна. */
  @Get(":id")
  find_one(@Param("id") id: string) {
    return this.vacancy_service.find_one(id);
  }

  @Post()
  create(@Body() dto: CreateVacancyDto) {
    return this.vacancy_service.create(dto);
  }

  @Patch(":id")
  update(@Param("id") id: string, @Body() dto: UpdateVacancyDto) {
    return this.vacancy_service.update(id, dto);
  }

  @Delete(":id")
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param("id") id: string): Promise<void> {
    return this.vacancy_service.remove(id);
  }
}
