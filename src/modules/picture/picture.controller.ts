import { Controller, HttpCode, HttpStatus, Post, UseGuards } from "@nestjs/common";
import { AccessTokenGuard } from "@/shared/common/guards";
import { PictureService } from "./picture.service";

@Controller("secret/pictures")
@UseGuards(AccessTokenGuard)
export class PictureController {
  constructor(private readonly picture_service: PictureService) {}

  /**
   * Выдаёт одноразовую ссылку для прямой загрузки в Cloudflare.
   * Клиент льёт файл на upload_url, затем присылает id при создании/правке.
   */
  @Post("direct-upload")
  @HttpCode(HttpStatus.CREATED)
  create_direct_upload() {
    return this.picture_service.create_direct_upload();
  }
}
