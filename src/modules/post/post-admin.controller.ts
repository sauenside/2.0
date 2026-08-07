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
  Query,
  UseGuards,
} from "@nestjs/common";
import { AccessTokenGuard } from "@/shared/common/guards";
import { CreatePostDto } from "./dto/create-post.dto";
import { PostQueryDto } from "./dto/post-query.dto";
import { UpdatePostDto } from "./dto/update-post.dto";
import { PostService } from "./post.service";

@Controller("secret/posts")
@UseGuards(AccessTokenGuard)
export class PostAdminController {
  constructor(private readonly post_service: PostService) {}

  @Get()
  find_all(@Query() query: PostQueryDto) {
    return this.post_service.find_admin_page(query);
  }

  @Get(":id")
  find_one(@Param("id") id: string) {
    return this.post_service.find_admin_one(id);
  }

  @Post()
  create(@Body() dto: CreatePostDto) {
    return this.post_service.create(dto);
  }

  @Patch(":id")
  update(@Param("id") id: string, @Body() dto: UpdatePostDto) {
    return this.post_service.update(id, dto);
  }

  @Delete(":id")
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param("id") id: string): Promise<void> {
    return this.post_service.remove(id);
  }
}
