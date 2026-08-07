import { Injectable } from "@nestjs/common";
import { nanoid } from "nanoid";
import { Language, Prisma, PrismaService, Status } from "@/shared/database/prisma";

const NOTE_INCLUDE = {
  translations: true,
} satisfies Prisma.NoteInclude;

export type NoteWithTranslations = Prisma.NoteGetPayload<{
  include: typeof NOTE_INCLUDE;
}>;

@Injectable()
export class NoteRepository {
  constructor(private readonly prisma: PrismaService) {}

  async find_many(statuses: Status[]): Promise<NoteWithTranslations[]> {
    return this.prisma.note.findMany({
      where: { status: { in: statuses } },
      include: NOTE_INCLUDE,
      orderBy: [{ sort_number: "asc" }, { created_at: "asc" }],
    });
  }

  async find_by_id(id: string): Promise<NoteWithTranslations | null> {
    return this.prisma.note.findUnique({
      where: { id },
      include: NOTE_INCLUDE,
    });
  }

  async create(data: Prisma.NoteCreateInput): Promise<NoteWithTranslations> {
    return this.prisma.note.create({ data, include: NOTE_INCLUDE });
  }

  async update(
    id: string,
    data: Prisma.NoteUpdateInput,
    translations?: { language: Language; name: string }[],
  ): Promise<NoteWithTranslations> {
    return this.prisma.$transaction(async (transaction) => {
      if (translations) {
        await transaction.noteTranslation.deleteMany({
          where: { note_id: id },
        });
        await transaction.noteTranslation.createMany({
          data: translations.map((translation) => ({
            id: nanoid(),
            note_id: id,
            language: translation.language,
            name: translation.name,
          })),
        });
      }

      return transaction.note.update({
        where: { id },
        data,
        include: NOTE_INCLUDE,
      });
    });
  }

  async delete(id: string): Promise<void> {
    await this.prisma.note.delete({ where: { id } });
  }

  /** В схеме связь стоит на Cascade — без этой проверки метка молча слетела бы со всех товаров. */
  async count_product_links(note_id: string): Promise<number> {
    return this.prisma.productNote.count({ where: { note_id } });
  }

  // --- связь с товаром ---

  async find_product_notes(product_id: string) {
    return this.prisma.productNote.findMany({
      where: { product_id },
      include: { note: { include: NOTE_INCLUDE } },
      orderBy: { sort_number: "asc" },
    });
  }

  async set_product_notes(
    product_id: string,
    items: { note_id: string; sort_number?: number }[],
  ): Promise<void> {
    await this.prisma.$transaction(async (transaction) => {
      await transaction.productNote.deleteMany({ where: { product_id } });

      if (items.length > 0) {
        await transaction.productNote.createMany({
          data: items.map((item) => ({
            product_id,
            note_id: item.note_id,
            sort_number: item.sort_number ?? 0,
          })),
        });
      }
    });
  }

  async count_existing_notes(ids: string[]): Promise<number> {
    return this.prisma.note.count({ where: { id: { in: ids } } });
  }
}
