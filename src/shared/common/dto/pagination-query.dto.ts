import { Type } from "class-transformer";
import { IsInt, IsOptional, Max, Min } from "class-validator";

/**
 * Общая пагинация для растущих списков. Меню ограничено по размеру,
 * а вот новости и отзывы копятся бесконечно.
 */
export class PaginationQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: "limit должен быть целым числом" })
  @Min(1, { message: "limit должен быть не меньше 1" })
  @Max(100, { message: "limit должен быть не больше 100" })
  limit?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: "offset должен быть целым числом" })
  @Min(0, { message: "offset не может быть отрицательным" })
  offset?: number;
}

export const DEFAULT_PAGE_LIMIT = 20;
