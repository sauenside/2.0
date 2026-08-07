import { Controller, Get, Query } from "@nestjs/common";
import { PaginationQueryDto } from "@/shared/common/dto";
import { VacancyService } from "./vacancy.service";

/**
 * Список сразу несёт описание — отдельной публичной карточки нет,
 * вакансий немного и текст короткий.
 */
@Controller("vacancies")
export class VacancyController {
  constructor(private readonly vacancy_service: VacancyService) {}

  @Get()
  find_all(@Query() query: PaginationQueryDto) {
    return this.vacancy_service.find_public_page(query);
  }
}
