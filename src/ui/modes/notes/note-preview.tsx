import { Link } from '@tanstack/react-router';

import type { Note } from '@/domain/atoms/note';
import type { AttachmentTarget } from '@/domain/events/note';

import { FOCUS_RING } from '@/ui/components/focus-ring';
import { SectionHeader } from '@/ui/components/section-header';
import { Button } from '@/ui/components/ui/button';

import { noteRowText } from './notes';
import { MarkdownView } from './markdown-view';

/**
 * A note as another entity's detail shows it (`05-modules/notes.md` §Surfaces —
 * Note detail).
 *
 * The doc calls this a "read-only mode" and then says its first behaviour is
 * "tapping opens the editor", which is a preview. It is drawn as one: the
 * rendered body (Markdown, auto-linking and all), and one tap to edit.
 */

export function NotePreview({ note }: { readonly note: Note }) {
  return (
    <Link
      to="/notes/$noteId"
      params={{ noteId: note.id }}
      aria-label={`Open note: ${noteRowText(note).title}`}
      className={`flex flex-col gap-space-2 rounded-lg border border-border-default bg-bg-raised p-space-4 shadow-elevation-1 ${FOCUS_RING}`}
    >
      <MarkdownView body={note.body} />
    </Link>
  );
}

/**
 * The Notes block on a Task, Event or Habit detail: every note attached, plus
 * the door that writes a new one onto **this** entity — the one case where a new
 * note does not start on today's Day (ADR 0037).
 */
export function NotesSection({
  target,
  notes,
}: {
  readonly target: AttachmentTarget;
  readonly notes: readonly Note[];
}) {
  return (
    <section aria-label="Notes" className="flex flex-col gap-space-2">
      <SectionHeader
        title="Notes"
        aside={
          <Button asChild variant="link" size="sm">
            <Link to="/notes/new" search={{ to: `${target.type}:${target.id}` }}>
              Add note
            </Link>
          </Button>
        }
      />

      {notes.length === 0 ? (
        <p className="text-type-body text-text-secondary">Nothing written here yet.</p>
      ) : (
        <ul className="flex flex-col gap-space-3">
          {notes.map((note) => (
            <li key={note.id}>
              <NotePreview note={note} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
