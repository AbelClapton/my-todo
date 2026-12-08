import type { Note } from '@/domain/atoms/note';
import type { LogEntry } from '@/domain/events';
import { withOptional } from '@/domain/optional';

/**
 * The Note fold. Shared by `task_detail`, `note_list` and the Day view's notes.
 *
 * **Shadowing is free here.** ADR 0035 says that within one editing session only
 * the last `note.edited` is read. A projection folds in total order and each
 * edit replaces the body, so the last one wins by construction — the rule would
 * only need code in a projection that *accumulated* per entry, such as an index
 * that appended a document per write. `note_list`'s Recent scope reads
 * `edited_at`, which is the same last-write answer.
 */
export function applyNoteEntry(notes: readonly Note[], entry: LogEntry): readonly Note[] {
  switch (entry.type) {
    case 'note.created': {
      const { note_id, body, title, attached_to } = entry.payload;
      const note: Note = {
        id: note_id,
        body,
        attached_to,
        deleted: false,
        created_at: entry.timestamp,
        edited_at: entry.timestamp,
      };
      return [...notes, withOptional(note, { title })];
    }
    case 'note.edited': {
      // "Carries the whole body", so an absent title means *no title* rather
      // than *unchanged* — the same optional-absent rule as every other payload.
      const { note_id, body, title } = entry.payload;
      return notes.map((note) =>
        note.id === note_id
          ? withOptional({ ...note, body, edited_at: entry.timestamp }, { title })
          : note,
      );
    }
    case 'note.reattached': {
      const { note_id, to } = entry.payload;
      return notes.map((note) => (note.id === note_id ? { ...note, attached_to: to } : note));
    }
    case 'note.deleted': {
      const { note_id } = entry.payload;
      return notes.map((note) => (note.id === note_id ? { ...note, deleted: true } : note));
    }
    default:
      return notes;
  }
}
