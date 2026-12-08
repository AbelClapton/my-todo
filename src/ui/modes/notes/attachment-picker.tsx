import { useMemo, useState } from 'react';

import type { CalendarEvent } from '@/domain/atoms/calendar-event';
import type { Task } from '@/domain/atoms/task';
import type { AttachmentTarget } from '@/domain/events/note';
import { foldLog } from '@/projections/framework';
import { applyHabitEntry, type HabitPlan } from '@/projections/habit-fold';
import { applyTaskEntry } from '@/projections/task-fold';
import { applyCalendarEntry } from '@/projections/day-view';

import { FOCUS_RING } from '@/ui/components/focus-ring';
import { Sheet } from '@/ui/components/sheet';
import { useLog } from '@/ui/data/use-log';
import { formatDay } from '@/ui/format';

import { usePeople, useToday } from './use-notes';

/**
 * The attachment target picker (`05-modules/notes.md` §Attaching and
 * reattaching). One picker for the three places a note's target changes: the New
 * note's chip, the editor's chip, and "Move to…" (ADR 0037).
 *
 * Protocols are absent on purpose: their detail screen is Phase 4, and an option
 * that leads nowhere is not a door.
 */

export type AttachmentOption = {
  readonly target: AttachmentTarget;
  readonly label: string;
  readonly group: string;
};

export function AttachmentPicker({
  open,
  onOpenChange,
  onPick,
  current,
}: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly onPick: (target: AttachmentTarget) => void;
  readonly current?: AttachmentTarget;
}) {
  const [query, setQuery] = useState('');
  const options = useAttachmentOptions();
  const needle = query.trim().toLowerCase();
  const shown =
    needle === '' ? options : options.filter((option) => option.label.toLowerCase().includes(needle));

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!next) setQuery('');
        onOpenChange(next);
      }}
      title="Attach to"
      description="Every note belongs to one thing."
    >
      <div className="flex flex-col gap-space-3 px-space-5 pb-space-6">
        <input
          type="search"
          aria-label="Search targets"
          placeholder="Search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className={`h-control-lg rounded-md border border-border-default bg-bg-sunken px-space-4 text-type-body text-text-primary ${FOCUS_RING}`}
        />
        <ul className="flex flex-col overflow-y-auto">
          {shown.map((option) => {
            const picked = current?.type === option.target.type && current.id === option.target.id;
            return (
              <li key={`${option.target.type}:${option.target.id}`}>
                <button
                  type="button"
                  aria-current={picked ? 'true' : undefined}
                  onClick={() => {
                    setQuery('');
                    onPick(option.target);
                  }}
                  className={`flex min-h-control-md w-full items-center justify-between gap-space-3 rounded-md px-space-3 text-left text-type-body ${FOCUS_RING} ${
                    picked ? 'text-accent-text' : 'text-text-primary'
                  }`}
                >
                  <span className="min-w-0 truncate">{option.label}</span>
                  <span className="shrink-0 text-type-footnote text-text-secondary">
                    {option.group}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        {shown.length === 0 ? (
          <p className="text-type-body text-text-secondary">Nothing matches that.</p>
        ) : null}
      </div>
    </Sheet>
  );
}

/** Today, then the entities the log holds, in the order a reader looks for them. */
function useAttachmentOptions(): readonly AttachmentOption[] {
  const { entries } = useLog();
  const today = useToday();
  const people = usePeople();

  return useMemo(() => {
    const tasks = foldLog<readonly Task[]>({ empty: [], apply: applyTaskEntry }, entries).filter(
      (task) => task.state === 'open' || task.state === 'someday',
    );
    const habits = foldLog<readonly HabitPlan[]>(
      { empty: [], apply: applyHabitEntry },
      entries,
    ).filter((plan) => plan.habit.state === 'active');
    const events = foldLog<readonly CalendarEvent[]>(
      { empty: [], apply: applyCalendarEntry },
      entries,
    ).filter((event) => !event.deleted);

    return [
      { target: { type: 'day', id: today }, label: 'Today', group: 'Day' },
      ...tasks
        .sort((a, b) => a.title.localeCompare(b.title))
        .map((task) => ({
          target: { type: 'task', id: task.id } as const,
          label: task.title,
          group: 'Task',
        })),
      ...habits
        .sort((a, b) => a.habit.name.localeCompare(b.habit.name))
        .map((plan) => ({
          target: { type: 'habit', id: plan.habit.id } as const,
          label: plan.habit.name,
          group: 'Habit',
        })),
      ...events
        .sort((a, b) => (a.start < b.start ? 1 : -1))
        .map((event) => ({
          target: { type: 'event', id: event.id } as const,
          label: event.title,
          group: `Event · ${formatDay(event.day)}`,
        })),
      ...people.map((person) => ({
        target: { type: 'person', id: person.id } as const,
        label: person.name,
        group: 'Person',
      })),
    ];
  }, [entries, people, today]);
}
