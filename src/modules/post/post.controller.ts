import { Controller, Get, Param, Query } from "@nestjs/common";
import { PostQueryDto } from "./dto/post-query.dto";
import { PostService } from "./post.service";

/**
 * Публикации читает клиент: лента с фильтром по типу и карточка.
 * Видимость определяет только status — published_at показывается как дата.
 */
@Controller("posts")
export class PostController {
  constructor(private readonly post_service: PostService) {}

  @Get()
  find_all(@Query() query: PostQueryDto) {
    return this.post_service.find_public_page(query);
  }

  @Get(":id")
  find_one(@Param("id") id: string) {
    return this.post_service.find_public_one(id);
  }
}
