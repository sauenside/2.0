import { PartialType } from "@nestjs/mapped-types";
import { CreateCompositeDto } from "./create-composite.dto";

export class UpdateCompositeDto extends PartialType(CreateCompositeDto) {}
