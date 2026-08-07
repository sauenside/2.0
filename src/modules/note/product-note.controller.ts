import { Body, Controller, Get, Param, Put, UseGuards } from "@nestjs/common";
import { AccessTokenGuard } from "@/shared/common/guards";
import { SetProductNotesDto } from "./dto/set-product-notes.dto";
import { NoteService } from "./note.service";

/**
 * Метки конкретного товара. Маршрут под /secret/products, но живёт
 * в note-модуле — это про метки, а не про сам товар.
 */
@Controller("secret/products/:product_id/notes")
@UseGuards(AccessTokenGuard)
export class ProductNoteController {
  constructor(private readonly note_service: NoteService) {}

  @Get()
  find_all(@Param("product_id") product_id: string) {
    return this.note_service.find_product_notes(product_id);
  }

  @Put()
  set_all(
    @Param("product_id") product_id: string,
    @Body() dto: SetProductNotesDto,
  ) {
    return this.note_service.set_product_notes(product_id, dto);
  }
}
