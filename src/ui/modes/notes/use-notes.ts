import { useEffect, useMemo, useRef } from 'react';
import { ulid } from 'ulid';

import type { Note } from '@/domain/atoms/note';
import { DEFAULT_DAY_BOUNDARY_HOUR, dayAt } from '@/domain/day';
import type { LogEntry } from '@/domain/events';
import type { AttachmentTarget } from '@/domain/events/note';
import type { DateString } from '@/domain/ids';
import { foldLog } from '@/projections/framework';
import { applyHabitEntry, type HabitPlan } from '@/projections/habit-fold';
import {
  computeNoteList,
  type AttachmentKind,
  type NoteListRow,
  type NoteScope,
} from '@/projections/note-list';
import { applyNoteEntry } from '@/projections/note-fold';
import { applyTaskEntry } from '@/projections/task-fold';
import { applyCalendarEntry } from '@/projections/day-view';

import type { Task } from '@/domain/atoms/task';
import type { CalendarEvent } from '@/domain/atoms/calendar-event';

import { useLog } from '@/ui/data/use-log';
import { dailyNoteTitle, formatDay } from '@/ui/format';

import type { PersonName } from './markdown';

/**
 * What the Notes mode reads (`05-modules/notes.md`, `projections/note-list.ts`).
 *
 * "Today" and the timezone travel from here rather than from the projection,
 * which is not allowed to read a clock.
 */

export type NoteFilters = {
  readonly attachment?: AttachmentKind;
  readonly area_id?: string;
  readonly person_id?: string;
};

export function useToday(): DateString {
  const tzOffsetMinutes = useMemo(() => -new Date().getTimezoneOffset(), []);
  return useMemo(
    () => dayAt(new Date().toISOString(), tzOffsetMinutes, DEFAULT_DAY_BOUNDARY_HOUR),
    [tzOffsetMinutes],
  );
}

export type UseNotes = {
  readonly today: DateString;
  readonly rows: readonly NoteListRow[];
  readonly canWrite: boolean;
};

export function useNotes(scope: NoteScope, filters: NoteFilters = {}): UseNotes {
  const { entries, status } = useLog();
  const today = useToday();
  const tzOffsetMinutes = useMemo(() => -new Date().getTimezoneOffset(), []);

  const rows = useMemo(
    () =>
      computeNoteList(entries, {
        scope,
        today,
        tz_offset_minutes: tzOffsetMinutes,
        ...(filters.attachment === undefined ? {} : { attachment: filters.attachment }),
        ...(filters.area_id === undefined ? {} : { area_id: filters.area_id }),
        ...(filters.person_id === undefined ? {} : { person_id: filters.person_id }),
      }),
    [entries, filters.area_id, filters.attachment, filters.person_id, scope, today, tzOffsetMinutes],
  );

  return { today, rows, canWrite: status === 'ready' };
}

export function useAllNotes(): readonly Note[] {
  const { entries } = useLog();
  return useMemo(
    () => foldLog<readonly Note[]>({ empty: [], apply: applyNoteEntry }, entries).filter((note) => !note.deleted),
    [entries],
  );
}

export type UseNote = {
  readonly note: Note | undefined;
  readonly previous?: Note;
  readonly canWrite: boolean;
  readonly today: DateString;
  /** Everything written to this note, newest last — the session's undo history. */
  readonly entries: readonly LogEntry[];
};

export function useNote(noteId: string): UseNote {
  const { entries, status } = useLog();
  const today = useToday();

  return useMemo(() => {
    const notes = foldLog<readonly Note[]>({ empty: [], apply: applyNoteEntry }, entries);
    const note = notes.find((candidate) => candidate.id === noteId && !candidate.deleted);
    return {
      note,
      canWrite: status === 'ready',
      today,
      entries: entries.filter((entry) => {
        if (!('note_id' in entry.payload)) return false;
        return entry.payload.note_id === noteId;
      }),
    };
  }, [entries, noteId, status, today]);
}

/** Notes attached to one entity, for the preview a detail screen draws. */
export function useNotesFor(target: AttachmentTarget | undefined): readonly Note[] {
  const notes = useAllNotes();
  return useMemo(() => {
    if (target === undefined) return [];
    return notes
      .filter((note) => note.attached_to.type === target.type && note.attached_to.id === target.id)
      .sort((a, b) => (a.edited_at < b.edited_at ? 1 : a.edited_at > b.edited_at ? -1 : 0));
  }, [notes, target?.id, target?.type]);
}

type Names = {
  readonly tasks: ReadonlyMap<string, string>;
  readonly habits: ReadonlyMap<string, string>;
  readonly events: ReadonlyMap<string, string>;
  readonly people: ReadonlyMap<string, PersonName>;
};

function namesOf(entries: readonly LogEntry[]): Names {
  const tasks = foldLog<readonly Task[]>({ empty: [], apply: applyTaskEntry }, entries);
  const habits = foldLog<readonly HabitPlan[]>({ empty: [], apply: applyHabitEntry }, entries);
  const events = foldLog<readonly CalendarEvent[]>({ empty: [], apply: applyCalendarEntry }, entries);

  const people = new Map<string, PersonName>();
  const archived = new Set<string>();
  for (const entry of entries) {
    switch (entry.type) {
      case 'person.created':
      case 'person.renamed':
        people.set(entry.payload.person_id, {
          id: entry.payload.person_id,
          name: entry.payload.name,
        });
        break;
      case 'person.archived':
        archived.add(entry.payload.person_id);
        break;
      case 'person.unarchived':
        archived.delete(entry.payload.person_id);
        break;
      default:
        break;
    }
  }
  for (const id of archived) {
    people.delete(id);
  }

  return {
    tasks: new Map(tasks.filter((task) => task.state !== 'deleted').map((task) => [task.id, task.title])),
    habits: new Map(habits.map((plan) => [plan.habit.id, plan.habit.name])),
    events: new Map(events.filter((event) => !event.deleted).map((event) => [event.id, event.title])),
    people,
  };
}

/**
 * The note row's attachment chip (`05-modules/notes.md` §The note row): it names
 * the **entity**, so a note on a task reads "→ Buy standing desk" and a note on
 * a Day reads "→ Today".
 */
export function useAttachmentLabel(): (target: AttachmentTarget) => string {
  const { entries } = useLog();
  const today = useToday();
  const names = useMemo(() => namesOf(entries), [entries]);

  return useMemo(
    () => (target: AttachmentTarget): string => {
      switch (target.type) {
        case 'task':
          return names.tasks.get(target.id) ?? 'A task';
        case 'habit':
          return names.habits.get(target.id) ?? 'A habit';
        case 'event':
          return names.events.get(target.id) ?? 'An event';
        case 'person':
          return names.people.get(target.id)?.name ?? 'Someone';
        case 'protocol':
          return 'A protocol';
        case 'day':
          return target.id === today ? 'Today' : formatDay(target.id);
      }
    },
    [names, today],
  );
}

/** Everyone the app knows, for the auto-linking rule and the Person filter. */
export function usePeople(): readonly PersonName[] {
  const { entries } = useLog();
  return useMemo(() => [...namesOf(entries).people.values()], [entries]);
}

/**
 * The Daily scope is never empty (`05-modules/notes.md` §Empty states), which
 * only holds if today's Daily Note exists. Rollover writes it when the Day view
 * opens; this makes the Notes mode able to promise the same thing without going
 * through the Calendar first. Both writers check the same designation, and the
 * check is the `handled` ref plus the log, so a second visit writes nothing.
 */
export function useEnsureDailyNote(today: DateString): void {
  const { entries, append, status } = useLog();
  const handled = useRef<string | null>(null);

  const designated = useMemo(
    () =>
      entries.some(
        (entry) => entry.type === 'day.note_created' && entry.payload.day === today,
      ),
    [entries, today],
  );

  useEffect(() => {
    if (status !== 'ready' || handled.current === today || designated) {
      return;
    }
    handled.current = today;
    void (async () => {
      const noteId = ulid();
      await append({
        type: 'note.created',
        actor: { type: 'system' },
        payload: {
          note_id: noteId,
          title: dailyNoteTitle(today),
          body: '',
          attached_to: { type: 'day', id: today },
        },
      });
      await append({
        type: 'day.note_created',
        actor: { type: 'system' },
        payload: { note_id: noteId, day: today },
      });
    })();
  }, [append, designated, status, today]);
}
