import { PartialType } from "@nestjs/mapped-types";
import { CreateCategoryDto } from "./create-category.dto";

/**
 * Все поля необязательны. translations, если переданы, полностью заменяют
 * прежний набор переводов (см. сервис) — частичное обновление одного языка
 * делается повторной отправкой всего массива.
 */
export class UpdateCategoryDto extends PartialType(CreateCategoryDto) {}
