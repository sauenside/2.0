import { PartialType } from "@nestjs/mapped-types";
import { CreateAttributeDto } from "./create-attribute.dto";

/**
 * value_type здесь тоже необязателен, но сменить его получится только пока
 * у атрибута нет значений — иначе сервис вернёт 409 (в базе стоит
 * композитный FK с onUpdate: Restrict).
 */
export class UpdateAttributeDto extends PartialType(CreateAttributeDto) {}
