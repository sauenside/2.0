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
import { CreateNoteDto } from "./dto/create-note.dto";
import { UpdateNoteDto } from "./dto/update-note.dto";
import { NoteService } from "./note.service";

/**
 * Метки нужны админке; клиент видит их на странице товара.
 */
@Controller("secret/notes")
@UseGuards(AccessTokenGuard)
export class NoteAdminController {
  constructor(private readonly note_service: NoteService) {}

  @Get()
  find_all() {
    return this.note_service.find_all();
  }

  @Get(":id")
  find_one(@Param("id") id: string) {
    return this.note_service.find_one(id);
  }

  @Post()
  create(@Body() dto: CreateNoteDto) {
    return this.note_service.create(dto);
  }

  @Patch(":id")
  update(@Param("id") id: string, @Body() dto: UpdateNoteDto) {
    return this.note_service.update(id, dto);
  }

  @Delete(":id")
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param("id") id: string): Promise<void> {
    return this.note_service.remove(id);
  }
}
