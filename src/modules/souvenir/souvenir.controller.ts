import { Controller, Get } from "@nestjs/common";
import { SouvenirService } from "./souvenir.service";

/**
 * Витрина для клиента: дерево категорий с плитками товаров.
 * Видно ACTIVE и UNAVAILABLE — второе фронт гасит серым.
 */
@Controller("souvenir")
export class SouvenirController {
  constructor(private readonly souvenir_service: SouvenirService) {}

  @Get()
  find_tree() {
    return this.souvenir_service.find_public_tree();
  }
}
