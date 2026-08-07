import { Module } from "@nestjs/common";
import { PictureModule } from "@/modules/picture/picture.module";
import { SouvenirAdminController } from "./souvenir-admin.controller";
import { SouvenirController } from "./souvenir.controller";
import { SouvenirRepository } from "./souvenir.repository";
import { SouvenirService } from "./souvenir.service";

@Module({
  imports: [PictureModule],
  controllers: [SouvenirController, SouvenirAdminController],
  providers: [SouvenirRepository, SouvenirService],
  exports: [SouvenirService],
})
export class SouvenirModule {}
