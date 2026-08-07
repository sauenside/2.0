import { EventEmitter2 } from "@nestjs/event-emitter";
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { nanoid } from "nanoid";
import {
  ADMIN_STATUSES,
  CATALOG_CHANGED_EVENT,
} from "@/shared/common/constants";
import {
  assert_no_duplicates,
  assert_unique_languages,
} from "@/shared/common/validators";
import { ProductService } from "@/modules/product/product.service";
import { to_note_view } from "./note.mapper";
import { NoteRepository, NoteWithTranslations } from "./note.repository";
import { CreateNoteDto } from "./dto/create-note.dto";
import { SetProductNotesDto } from "./dto/set-product-notes.dto";
import { UpdateNoteDto } from "./dto/update-note.dto";

@Injectable()
export class NoteService {
  constructor(
    private readonly note_repository: NoteRepository,
    private readonly product_service: ProductService,
    private readonly event_emitter: EventEmitter2,
  ) {}

  /** Витрина закэширована — после любой правки каталога её надо сбросить. */
  private notify_catalog_changed(): void {
    this.event_emitter.emit(CATALOG_CHANGED_EVENT);
  }


  async find_all() {
    const notes = await this.note_repository.find_many(ADMIN_STATUSES);
    return notes.map(to_note_view);
  }

  async find_one(id: string) {
    return to_note_view(await this.get_existing(id));
  }

  async create(dto: CreateNoteDto) {
    assert_unique_languages(dto.translations);

    const created = await this.note_repository.create({
      id: nanoid(),
      emoji: dto.emoji,
      status: dto.status,
      sort_number: dto.sort_number,
      translations: {
        create: dto.translations.map((translation) => ({
          id: nanoid(),
          language: translation.language,
          name: translation.name,
        })),
      },
    });

    this.notify_catalog_changed();
    return to_note_view(created);
  }

  async update(id: string, dto: UpdateNoteDto) {
    await this.get_existing(id);

    if (dto.translations) {
      assert_unique_languages(dto.translations);
    }

    const updated = await this.note_repository.update(
      id,
      {
        emoji: dto.emoji,
        status: dto.status,
        sort_number: dto.sort_number,
      },
      dto.translations,
    );

    this.notify_catalog_changed();
    return to_note_view(updated);
  }

  async remove(id: string): Promise<void> {
    await this.get_existing(id);

    const links = await this.note_repository.count_product_links(id);
    if (links > 0) {
      throw new ConflictException(
        "нельзя удалить метку: она стоит на товарах",
      );
    }

    await this.note_repository.delete(id);
    this.notify_catalog_changed();
  }

  // --- связь с товаром ---

  async find_product_notes(product_id: string) {
    await this.assert_product_exists(product_id);

    const links = await this.note_repository.find_product_notes(product_id);
    return links.map((link) => to_note_view(link.note));
  }

  async set_product_notes(product_id: string, dto: SetProductNotesDto) {
    await this.assert_product_exists(product_id);

    const ids = dto.notes.map((item) => item.note_id);
    assert_no_duplicates(ids, "метки в списке не должны повторяться");

    if (ids.length > 0) {
      const found = await this.note_repository.count_existing_notes(ids);
      if (found !== ids.length) {
        throw new BadRequestException("некоторые метки не найдены");
      }
    }

    await this.note_repository.set_product_notes(product_id, dto.notes);
    this.notify_catalog_changed();

    return this.find_product_notes(product_id);
  }

  private async get_existing(id: string): Promise<NoteWithTranslations> {
    const note = await this.note_repository.find_by_id(id);
    if (!note) {
      throw new NotFoundException("метка не найдена");
    }
    return note;
  }

  private async assert_product_exists(product_id: string): Promise<void> {
    if (!(await this.product_service.exists(product_id))) {
      throw new NotFoundException("товар не найден");
    }
  }
}
