import { useMemo } from 'react';

import { DEFAULT_DAY_BOUNDARY_HOUR, dayAt } from '@/domain/day';
import type { DateString } from '@/domain/ids';
import { computeTaskList, type TaskListRow, type TaskScope } from '@/projections/task-list';

import { useAreas } from '@/ui/data/use-areas';
import { useLog } from '@/ui/data/use-log';

/**
 * What the Tasks mode **reads**.
 *
 * A read is a projection over the log and nothing else: the mode never keeps its
 * own copy of a task and never mutates one
 * (`02-architecture/projections.md`). The writes are in `use-task-writes.ts`, so
 * a screen that only reads does not have to hold them.
 */

export type UseTasksResult = {
  readonly rows: readonly TaskListRow[];
  /** The Day the list is read on. */
  readonly today: DateString;
};

export function useTasks(scope: TaskScope): UseTasksResult {
  const { entries } = useLog();

  /**
   * The Day, at the boundary that frames Days (ADR 0027).
   *
   * Until the `day_view` projection exists this reads the clock once, at mount,
   * with the shipping default boundary. That is a stand-in rather than a rule:
   * the real Day comes from `day.opened`, and it is stable for a whole session
   * because a Day does not turn over under an open app.
   */
  const today = useMemo<DateString>(() => {
    const now = new Date();
    return dayAt(now.toISOString(), -now.getTimezoneOffset(), DEFAULT_DAY_BOUNDARY_HOUR);
  }, []);

  const rows = useMemo(() => computeTaskList(entries, { scope, today }), [entries, scope, today]);

  return { rows, today };
}

/**
 * The Area names a task row reads, from the shared Areas hook
 * (ui/data/use-areas.ts): the built-ins are the fallback, and the four seeded
 * ones draw a glyph by id while every other Area is name-only.
 */
export function useAreaNames(): (areaId: string) => string {
  return useAreas().nameOf;
}