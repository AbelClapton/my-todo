import { useMemo } from 'react';

import type { CalendarEvent } from '@/domain/atoms/calendar-event';
import { localDayOf } from '@/domain/day';

import { computeDayViewState } from '@/projections/day-view';

import { useLog } from '@/ui/data/use-log';

/**
 * One Event, read from the log.
 *
 * It folds `day_view`'s own Event state rather than a second fold, for the same
 * reason the Day view reuses `applyTaskEntry` (`02-architecture/projections.md`):
 * two folds would be two answers to "what is this event".
 *
 * The Day is derived from `start` at read time, exactly as `selectDayView` does,
 * because `calendar.updated` can move an event without naming a Day.
 */
export type UseEvent = {
  readonly event: CalendarEvent | undefined;
  readonly offsetMinutes: number;
};

export function useEvent(eventId: string): UseEvent {
  const { entries } = useLog();

  const offsetMinutes = useMemo(() => -new Date().getTimezoneOffset(), []);

  const event = useMemo<CalendarEvent | undefined>(() => {
    const state = computeDayViewState(entries);
    const found = state.events.find(
      (candidate) => candidate.id === eventId && !candidate.deleted,
    );
    return found === undefined
      ? undefined
      : { ...found, day: localDayOf(found.start, offsetMinutes) };
  }, [entries, eventId, offsetMinutes]);

  return { event, offsetMinutes };
}

/** `15:00` from an instant, in the reader's timezone. */
export function localClock(instant: string): string {
  const date = new Date(instant);
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

/** The local moment an instant falls on, in the form the Event form holds. */
export function localMoment(instant: string): { readonly day: string; readonly time: string } {
  const date = new Date(instant);
  // `toISOString` is UTC, so shift by the offset before slicing the Day.
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return { day: local.toISOString().slice(0, 10), time: localClock(instant) };
}
