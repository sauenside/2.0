import { Transform, Type } from "class-transformer";
import {
  ArrayMinSize,
  IsArray,
  IsEmail,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from "class-validator";
import { ServiceChargeType, Status } from "@/shared/database/prisma";
import { BranchTranslationDto } from "./branch-translation.dto";
import { ScheduleEntryDto } from "./schedule.dto";
import { SocialNetworkDto } from "./social-network.dto";

export class CreateBranchDto {
  @IsOptional()
  @IsString({ message: "logo должен быть строкой" })
  logo?: string;

  @IsOptional()
  @IsArray({ message: "banner должен быть массивом" })
  @IsString({ each: true, message: "banner должен содержать строки" })
  banner?: string[];

  /**
   * У филиала обычно несколько номеров (зал, доставка), поэтому массив.
   * Формат не проверяем — строгие регулярки ломаются на международных номерах.
   */
  @IsOptional()
  @IsArray({ message: "phones должен быть массивом" })
  @IsString({ each: true, message: "phones должен содержать строки" })
  @MinLength(5, { each: true, message: "телефон должен быть не короче 5 символов" })
  @MaxLength(32, { each: true, message: "телефон должен быть не длиннее 32 символов" })
  @Transform(({ value }) =>
    Array.isArray(value)
      ? value.map((item) => (typeof item === "string" ? item.trim() : item))
      : value,
  )
  phones?: string[];

  @IsOptional()
  @IsArray({ message: "emails должен быть массивом" })
  @IsEmail({}, { each: true, message: "email должен быть корректным" })
  emails?: string[];

  /** Форму задаёт DTO: в базе это Json, проверить его там нечем. */
  @IsOptional()
  @IsArray({ message: "social_networks должен быть массивом" })
  @ValidateNested({ each: true })
  @Type(() => SocialNetworkDto)
  social_networks?: SocialNetworkDto[];

  @IsOptional()
  @IsArray({ message: "schedule должен быть массивом" })
  @ValidateNested({ each: true })
  @Type(() => ScheduleEntryDto)
  schedule?: ScheduleEntryDto[];

  /** Тип и значение задаются вместе — это же проверяет CHECK в базе. */
  @IsOptional()
  @IsEnum(ServiceChargeType, { message: "недопустимый тип сервисного сбора" })
  service_charge_type?: ServiceChargeType;

  @IsOptional()
  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: "сервисный сбор должен быть числом" },
  )
  @Min(0, { message: "сервисный сбор не может быть отрицательным" })
  service_charge_value?: number;

  @IsOptional()
  @IsEnum(Status, { message: "недопустимый статус" })
  status?: Status;

  @IsOptional()
  @IsInt({ message: "sort_number должен быть целым числом" })
  @Min(0, { message: "sort_number не может быть отрицательным" })
  sort_number?: number;

  @IsArray({ message: "translations должен быть массивом" })
  @ArrayMinSize(1, { message: "нужен хотя бы один перевод" })
  @ValidateNested({ each: true })
  @Type(() => BranchTranslationDto)
  translations!: BranchTranslationDto[];
}
