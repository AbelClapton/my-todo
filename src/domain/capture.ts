import type { NoteCreatedPayload } from './events/note';
import type { DateString } from './ids';

/**
 * A capture nothing parsed (`06-flows/capture.md` §The capture outcomes).
 *
 * Tier 1 is Phase 3, so **every** capture this phase takes the low-confidence
 * band: the raw text becomes a note attached to today's Day, and the note's
 * title carries the `[unparsed]` prefix that is the inbox's only marker. It is a
 * day-attached note rather than a Daily Note, so it appears in Recent and All and
 * not in Daily (ADR 0036).
 *
 * The title is the first line because a note row draws the title and a one-line
 * capture is the common case; the body keeps the whole text, so nothing typed is
 * lost.
 */

/** The prefix `capture.md` specifies, and the one `inbox` reads. */
export const UNPARSED_PREFIX = '[unparsed]';

/** The note title's ceiling (`NoteCreatedSchema`). */
const MAX_TITLE_LENGTH = 500;

export function unparsedNote(
  text: string,
  noteId: string,
  day: DateString,
): NoteCreatedPayload {
  const trimmed = text.trim();
  const [firstLine = ''] = trimmed.split('\n');
  return {
    note_id: noteId,
    body: trimmed,
    title: `${UNPARSED_PREFIX} ${firstLine}`.slice(0, MAX_TITLE_LENGTH),
    attached_to: { type: 'day', id: day },
  };
}
