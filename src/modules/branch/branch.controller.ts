import { Controller, Get } from "@nestjs/common";
import { BranchService } from "./branch.service";

/**
 * Клиенту нужны адреса, телефоны и расписание. Пагинации нет:
 * филиалов единицы, список не растёт.
 */
@Controller("branches")
export class BranchController {
  constructor(private readonly branch_service: BranchService) {}

  @Get()
  find_all() {
    return this.branch_service.find_public_all();
  }
}
