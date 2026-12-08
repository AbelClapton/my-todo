import type { CalendarEvent } from '@/domain/atoms/calendar-event';
import type { Note } from '@/domain/atoms/note';
import type { Task } from '@/domain/atoms/task';
import { daysBetween, localDayOf } from '@/domain/day';
import type { LogEntry } from '@/domain/events';
import type { AttachmentTarget } from '@/domain/events/note';
import type { DateString } from '@/domain/ids';

import { applyCalendarEntry } from './day-view';
import { foldLog, type Fold, type Projection } from './framework';
import { applyHabitEntry, type HabitPlan } from './habit-fold';
import { applyNoteEntry } from './note-fold';
import { applyTaskEntry } from './task-fold';

/**
 * `note_list` — the Notes mode's list (`02-architecture/projections.md`).
 *
 * Three scopes that are not three filters on one list:
 *
 * - **Recent** — notes edited in the last 14 days, newest first.
 * - **All** — every note, filtered by attachment type, Area or Person.
 * - **Daily** — **a list of Days.** It reads `day.note_created` and shows the
 *   note each entry names, so it holds one per Day by construction. A note
 *   attached to a Day that no `day.note_created` names is a *day-attached note*
 *   and appears in the other two scopes only (ADR 0036).
 *
 * The Area and Person filters are resolved through the attachment: a note has no
 * Area of its own, so it inherits its task's or its habit's, and a note about an
 * Event counts for the people on it. That is why this projection folds tasks,
 * habits and events as well as notes — the same reason `day_view` does.
 */

export type NoteScope = 'recent' | 'all' | 'daily';

export type AttachmentKind = AttachmentTarget['type'];

/** `05-modules/notes.md` §Scopes: "edited in the last 14 days". */
export const RECENT_WINDOW_DAYS = 14;

export type NoteListParams = {
  readonly scope: NoteScope;
  /** The Day the list is read on; projections never read a clock. */
  readonly today: DateString;
  readonly attachment?: AttachmentKind;
  readonly area_id?: string;
  readonly person_id?: string;
  /** Needed to group an `edited_at` instant by its **local** Day. Defaults to UTC. */
  readonly tz_offset_minutes?: number;
};

export type NoteListRow = {
  readonly note: Note;
  /** Set only on a Daily Note: the Day whose `day.note_created` names it. */
  readonly day?: DateString;
};

export type NoteListView = readonly NoteListRow[];

export type NoteListState = {
  readonly notes: readonly Note[];
  /** Day → the note its `day.note_created` names. A later entry wins. */
  readonly days: ReadonlyMap<DateString, string>;
  /** Folded only so a note can inherit an Area or a Person from its target. */
  readonly tasks: readonly Task[];
  readonly habits: readonly HabitPlan[];
  readonly events: readonly CalendarEvent[];
};

export const emptyNoteList = (): NoteListState => ({
  notes: [],
  days: new Map(),
  tasks: [],
  habits: [],
  events: [],
});

export function applyNoteListEntry(state: NoteListState, entry: LogEntry): NoteListState {
  const notes = applyNoteEntry(state.notes, entry);
  const days = applyDayNote(state.days, entry);
  const tasks = applyTaskEntry(state.tasks, entry);
  const habits = applyHabitEntry(state.habits, entry);
  const events = applyCalendarEntry(state.events, entry);

  if (
    notes === state.notes &&
    days === state.days &&
    tasks === state.tasks &&
    habits === state.habits &&
    events === state.events
  ) {
    return state;
  }
  return { notes, days, tasks, habits, events };
}

function applyDayNote(
  days: ReadonlyMap<DateString, string>,
  entry: LogEntry,
): ReadonlyMap<DateString, string> {
  if (entry.type !== 'day.note_created') {
    return days;
  }
  // A later designation for the same Day wins, so "one per day" survives a log
  // that somehow holds two rather than depending on the writer being right.
  return new Map(days).set(entry.payload.day, entry.payload.note_id);
}

export const noteListFold: Fold<NoteListState> = { empty: emptyNoteList(), apply: applyNoteListEntry };

export function computeNoteListState(entries: readonly LogEntry[]): NoteListState {
  return foldLog(noteListFold, entries);
}

export function computeNoteList(
  entries: readonly LogEntry[],
  params: NoteListParams,
): NoteListView {
  return selectNoteRows(computeNoteListState(entries), params);
}

export function selectNoteRows(state: NoteListState, params: NoteListParams): NoteListView {
  const byId = new Map(state.notes.filter((note) => !note.deleted).map((note) => [note.id, note]));
  const traits = attachmentTraits(state);

  if (params.scope === 'daily') {
    return [...state.days.entries()]
      .sort(([a], [b]) => (a < b ? 1 : a > b ? -1 : 0))
      .flatMap(([day, noteId]) => {
        const note = byId.get(noteId);
        if (note === undefined || !matchesFilters(note, params, traits)) {
          return [];
        }
        return [{ note, day }];
      });
  }

  const offsetMinutes = params.tz_offset_minutes ?? 0;
  const rows: NoteListRow[] = [];
  for (const note of byId.values()) {
    if (!matchesFilters(note, params, traits)) {
      continue;
    }
    if (params.scope === 'recent' && !isRecent(note, params.today, offsetMinutes)) {
      continue;
    }
    rows.push({ note });
  }

  // Newest first: a note list is a question about time before it is one about
  // content.
  return rows.sort((a, b) => (a.note.edited_at < b.note.edited_at ? 1 : a.note.edited_at > b.note.edited_at ? -1 : 0));
}

function isRecent(note: Note, today: DateString, offsetMinutes: number): boolean {
  const editedDay = localDayOf(note.edited_at, offsetMinutes);
  const age = daysBetween(editedDay, today);
  // A note edited "in the future" (a clock correction) is still recent rather
  // than invisible; `age` is negative there and the comparison holds.
  return age < RECENT_WINDOW_DAYS;
}

type AttachmentTraits = ReadonlyMap<string, { readonly area_id?: string; readonly people: readonly string[] }>;

function attachmentKey(target: AttachmentTarget): string {
  return `${target.type}:${target.id}`;
}

function attachmentTraits(state: NoteListState): AttachmentTraits {
  const traits = new Map<string, { area_id?: string; people: readonly string[] }>();

  for (const task of state.tasks) {
    traits.set(`task:${task.id}`, { area_id: task.area_id, people: task.people });
  }
  for (const plan of state.habits) {
    traits.set(`habit:${plan.habit.id}`, { area_id: plan.habit.area_id, people: [] });
  }
  for (const event of state.events) {
    traits.set(`event:${event.id}`, { people: event.people });
  }
  return traits;
}

function matchesFilters(
  note: Note,
  params: NoteListParams,
  traits: AttachmentTraits,
): boolean {
  if (params.attachment !== undefined && note.attached_to.type !== params.attachment) {
    return false;
  }

  const target = note.attached_to;
  const trait = traits.get(attachmentKey(target));

  if (params.area_id !== undefined && trait?.area_id !== params.area_id) {
    return false;
  }

  if (params.person_id !== undefined) {
    const direct = target.type === 'person' && target.id === params.person_id;
    if (!direct && !(trait?.people.includes(params.person_id) ?? false)) {
      return false;
    }
  }

  return true;
}

export const noteListProjection: Projection<NoteListState, NoteListParams, NoteListView> = {
  name: 'note_list',
  fold: noteListFold,
  compute: computeNoteList,
};
