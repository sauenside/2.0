import { IsEnum, IsInt, Max, Min } from "class-validator";
import { Weekday } from "@/shared/common/enums";

/**
 * Один рабочий день. Время в минутах от полуночи — та же конвенция,
 * что у available_from/available_to товара.
 *
 * opens_at > closes_at означает работу за полночь (22:00–02:00) и разрешено.
 * День, которого нет в массиве, считается выходным — отдельный флаг не нужен.
 */
export class ScheduleEntryDto {
  @IsEnum(Weekday, { message: "недопустимый день недели" })
  day!: Weekday;

  @IsInt({ message: "opens_at должен быть целым числом минут" })
  @Min(0, { message: "opens_at не может быть отрицательным" })
  @Max(1439, { message: "opens_at должен быть меньше 1440" })
  opens_at!: number;

  @IsInt({ message: "closes_at должен быть целым числом минут" })
  @Min(0, { message: "closes_at не может быть отрицательным" })
  @Max(1439, { message: "closes_at должен быть меньше 1440" })
  closes_at!: number;
}
