import { NoteWithTranslations } from "./note.repository";

export function to_note_view(note: NoteWithTranslations) {
  return {
    id: note.id,
    emoji: note.emoji,
    status: note.status,
    sort_number: note.sort_number,
    translations: note.translations.map((translation) => ({
      language: translation.language,
      name: translation.name,
    })),
  };
}
