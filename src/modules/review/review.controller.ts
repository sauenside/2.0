import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
} from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import { ReviewService } from "./review.service";
import { CreateReviewDto } from "./dto/create-review.dto";
import { ReviewQueryDto } from "./dto/review-query.dto";

/**
 * Отправка отзыва — точка, куда любой аноним может слать что угодно, поэтому
 * жёсткий персональный throttle поверх глобального. Значения — из окружения.
 */
const REVIEW_THROTTLE = {
  default: {
    limit: Number(process.env.REVIEW_THROTTLE_LIMIT ?? 5),
    ttl: Number(process.env.REVIEW_THROTTLE_TTL ?? 60) * 1000,
  },
};

@Controller("reviews")
export class ReviewController {
  constructor(private readonly review_service: ReviewService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Throttle(REVIEW_THROTTLE)
  submit(@Body() dto: CreateReviewDto) {
    return this.review_service.submit(dto);
  }

  @Get()
  find_all(@Query() query: ReviewQueryDto) {
    return this.review_service.find_public_page(query);
  }
}
