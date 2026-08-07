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
  UseGuards,
} from "@nestjs/common";
import { AccessTokenGuard } from "@/shared/common/guards";
import { BranchService } from "./branch.service";
import { CreateBranchDto } from "./dto/create-branch.dto";
import { UpdateBranchDto } from "./dto/update-branch.dto";

@Controller("secret/branches")
@UseGuards(AccessTokenGuard)
export class BranchAdminController {
  constructor(private readonly branch_service: BranchService) {}

  @Get()
  find_all() {
    return this.branch_service.find_admin_all();
  }

  @Get(":id")
  find_one(@Param("id") id: string) {
    return this.branch_service.find_one(id);
  }

  @Post()
  create(@Body() dto: CreateBranchDto) {
    return this.branch_service.create(dto);
  }

  @Patch(":id")
  update(@Param("id") id: string, @Body() dto: UpdateBranchDto) {
    return this.branch_service.update(id, dto);
  }

  @Delete(":id")
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param("id") id: string): Promise<void> {
    return this.branch_service.remove(id);
  }
}
