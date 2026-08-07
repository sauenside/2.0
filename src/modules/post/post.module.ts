import { Module } from "@nestjs/common";
import { PictureModule } from "@/modules/picture/picture.module";
import { PostAdminController } from "./post-admin.controller";
import { PostController } from "./post.controller";
import { PostRepository } from "./post.repository";
import { PostService } from "./post.service";

@Module({
  imports: [PictureModule],
  controllers: [PostController, PostAdminController],
  providers: [PostRepository, PostService],
  exports: [PostService],
})
export class PostModule {}
