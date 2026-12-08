import type { Note } from '@/domain/atoms/note';
import type { Task } from '@/domain/atoms/task';
import { UNPARSED_PREFIX } from '@/domain/capture';
import type { LogEntry } from '@/domain/events';
import { BUILT_IN_AREA_IDS } from '@/domain/layers/area';

import { foldLog, type Fold, type Projection } from './framework';
import { applyNoteEntry } from './note-fold';
import { applyTaskEntry } from './task-fold';

/**
 * `inbox` — the captures that have not been classified yet
 * (`02-architecture/projections.md`).
 *
 * Two kinds, one rule each:
 *
 * - a **task** is here when it was created and has not since been scheduled,
 *   completed, archived, or marked someday. `task.created.source` is not the
 *   marker — a captured task typed by the user *is* `source: 'user'` — so this
 *   reads lifecycle state (ADR 0012).
 * - a **note** is here when its title carries the `[unparsed]` prefix capture
 *   writes, which is the only marker an unparsed capture has.
 *
 * **The two are listed apart, not interleaved**, because they leave by different
 * doors: a task is classified by the sort ritual's gestures, and a note by
 * editing it (`06-flows/capture.md` §The sort ritual, ADR 0016 — a note has no
 * `someday` and no removal state, so three of the four gestures cannot apply).
 * Each list is oldest-first: the inbox is drained rather than read, and the
 * capture the nudge exists for is the one that has waited longest.
 */

export type InboxState = {
  readonly tasks: readonly Task[];
  readonly notes: readonly Note[];
};

export type InboxView = {
  /** Unclassified tasks, in the order they were captured. */
  readonly tasks: readonly Task[];
  /** Unparsed notes, oldest first. */
  readonly notes: readonly Note[];
};

/** The projection reads nothing but the log. */
export type InboxParams = Record<string, never>;

export const emptyInbox = (): InboxState => ({ tasks: [], notes: [] });

export function applyInboxEntry(state: InboxState, entry: LogEntry): InboxState {
  const tasks = applyTaskEntry(state.tasks, entry);
  const notes = applyNoteEntry(state.notes, entry);
  if (tasks === state.tasks && notes === state.notes) {
    return state;
  }
  return { tasks, notes };
}

/**
 * The doc's "created but not subsequently scheduled, archived, or completed",
 * plus the two things the sort ritual writes itself:
 *
 * - **Someday** is a way out of the inbox, so a someday task is classified even
 *   though it is still open.
 * - **Attaching** is a classification. The ritual's fourth gesture gives the
 *   capture an Area, a Person, or a parent task, and `06-flows/capture.md` says
 *   a capture leaves the inbox when a ritual gesture classifies it — so a task
 *   that has been given any of those is no longer unsorted. Without this the
 *   Attach swipe would leave the card in place and the ritual would loop.
 *
 * All three temporal fields count as "scheduled": `scheduled_day` is the ritual's
 * Today, and `due` or `defer` is a date someone chose deliberately.
 */
export function isUnclassifiedTask(task: Task): boolean {
  return (
    task.state === 'open' &&
    task.scheduled_day === undefined &&
    task.due === undefined &&
    task.defer === undefined &&
    task.people.length === 0 &&
    task.parent_task_id === undefined &&
    task.area_id === BUILT_IN_AREA_IDS.inbox
  );
}

export function isUnparsedNote(note: Note): boolean {
  return !note.deleted && (note.title?.startsWith(UNPARSED_PREFIX) ?? false);
}

export function selectInbox(state: InboxState): InboxView {
  return {
    // Fold order is log order, so the tasks are already in capture order.
    tasks: state.tasks.filter(isUnclassifiedTask),
    notes: state.notes
      .filter(isUnparsedNote)
      .slice()
      .sort((a, b) => (a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 : 0)),
  };
}

export const inboxFold: Fold<InboxState> = { empty: emptyInbox(), apply: applyInboxEntry };

export function computeInboxState(entries: readonly LogEntry[]): InboxState {
  return foldLog(inboxFold, entries);
}

export function computeInbox(entries: readonly LogEntry[]): InboxView {
  return selectInbox(computeInboxState(entries));
}

export const inboxProjection: Projection<InboxState, InboxParams, InboxView> = {
  name: 'inbox',
  fold: inboxFold,
  compute: (entries) => computeInbox(entries),
};
