import { Module } from "@nestjs/common";
import { ProductModule } from "@/modules/product/product.module";
import { NoteAdminController } from "./note-admin.controller";
import { NoteRepository } from "./note.repository";
import { NoteService } from "./note.service";
import { ProductNoteController } from "./product-note.controller";

@Module({
  imports: [ProductModule],
  controllers: [NoteAdminController, ProductNoteController],
  providers: [NoteRepository, NoteService],
  exports: [NoteService],
})
export class NoteModule {}
