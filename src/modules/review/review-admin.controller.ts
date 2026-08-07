import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Query,
  UseGuards,
} from "@nestjs/common";
import { AccessTokenGuard } from "@/shared/common/guards";
import { ReviewService } from "./review.service";
import { AdminReviewQueryDto } from "./dto/admin-review-query.dto";
import { UpdateReviewStatusDto } from "./dto/update-review-status.dto";

@Controller("secret/reviews")
@UseGuards(AccessTokenGuard)
export class ReviewAdminController {
  constructor(private readonly review_service: ReviewService) {}

  @Get()
  find_all(@Query() query: AdminReviewQueryDto) {
    return this.review_service.find_admin_page(query);
  }

  @Patch(":id")
  change_status(
    @Param("id") id: string,
    @Body() dto: UpdateReviewStatusDto,
  ) {
    return this.review_service.change_status(id, dto);
  }

  @Delete(":id")
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param("id") id: string): Promise<void> {
    return this.review_service.remove(id);
  }
}
