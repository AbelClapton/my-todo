import type { Note } from '@/domain/atoms/note';
import type { Instant } from '@/domain/ids';

/**
 * The note row's three text parts (`05-modules/notes.md` §The note row).
 *
 * - **Title** — the note's own title, or the body's first line when it has none.
 * - **Preview** — two lines of the body, and the line used as the title is not
 *   repeated in it.
 * - **Edited** — "Edited 2d ago", a relative stamp inside the Recent window and
 *   a date beyond it, because "edited 43d ago" is a worse calendar than a date.
 */

export type NoteRowText = {
  readonly title: string;
  readonly preview: string;
};

const PLACEHOLDER = 'Untitled note';

export function noteRowText(note: Note): NoteRowText {
  const lines = bodyLines(note.body);
  const ownTitle = note.title?.trim();
  const title = ownTitle !== undefined && ownTitle !== '' ? ownTitle : (lines[0] ?? '');
  const rest = title === lines[0] ? lines.slice(1) : lines;

  return {
    title: title === '' ? PLACEHOLDER : title,
    preview: rest.slice(0, 2).join(' · '),
  };
}

/**
 * The body as the reader sees its lines: block markers and inline emphasis gone,
 * one entry per written line.
 *
 * Line-based rather than block-based on purpose — the row's title is *"the first
 * line of the body"*, and `parseMarkdown` joins a paragraph's lines into one,
 * which would make a four-line note a one-line title.
 */
export function bodyLines(body: string): readonly string[] {
  return body
    .split(/\r?\n/)
    .filter((line) => !/^\s*```/.test(line))
    .map((line) =>
      line
        .replace(/^\s*#{1,3}\s+/, '')
        .replace(/^\s*>\s?/, '')
        .replace(/^\s*[-*+]\s+\[( |x|X)\]\s+/, '')
        .replace(/^\s*(?:[-*+]|\d+[.)])\s+/, '')
        .replace(/\[([^\]]+)\]\([^)\s]+\)/g, '$1')
        .replace(/\*\*|__|~~|`/g, '')
        .trim(),
    )
    .filter((line) => line !== '');
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** `Edited 2d ago` — relative inside the Recent window, a date beyond it. */export function editedStamp(editedAt: Instant, now: number): string {
  const elapsed = now - Date.parse(editedAt);
  if (elapsed < MINUTE) {
    return 'Edited just now';
  }
  if (elapsed < HOUR) {
    return `Edited ${Math.floor(elapsed / MINUTE)}m ago`;
  }
  if (elapsed < DAY) {
    return `Edited ${Math.floor(elapsed / HOUR)}h ago`;
  }
  const days = Math.floor(elapsed / DAY);
  if (days < 14) {
    return `Edited ${days}d ago`;
  }
  return `Edited ${stampDate(editedAt)}`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;

function stampDate(instant: Instant): string {
  const date = new Date(instant);
  return `${date.getDate()} ${MONTHS[date.getMonth()]}`;
}
