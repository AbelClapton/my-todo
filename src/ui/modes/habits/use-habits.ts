import { useMemo } from 'react';

import type { LoggedComplianceState } from '@/domain/atoms/habit';
import { DEFAULT_DAY_BOUNDARY_HOUR, dayAt } from '@/domain/day';
import type { DateString } from '@/domain/ids';
import { foldLog } from '@/projections/framework';
import { habitCompliance, type HabitCompliance } from '@/projections/habit-compliance';
import { applyHabitEntry, emptyHabitFold, type HabitPlan } from '@/projections/habit-fold';

import { useAreas } from '@/ui/data/use-areas';
import { useLog } from '@/ui/data/use-log';

import { complianceWindow, habitIsDue } from './habits';

/**
 * Habits due today, with the two facts the row prints: the cadence's schedule is
 * the projection's, and the `x/y` is `habit_compliance` over the last 28 days.
 *
 * The log is folded **once** and each row asks its own window, rather than each
 * row folding the log (`projections/habit-compliance.ts` is split for this).
 *
 * **One scope is built.** Today is the scope with an action on it — the other two
 * (All, History) arrive with their own pass, and rendering a scope control with
 * two dead options would be two modes on paper and one in fact.
 */
export type HabitsTodayRow = {
  readonly plan: HabitPlan;
  readonly compliance: HabitCompliance;
  readonly areaName: string;
  /** Today's logged state, or `null` when the cadence scheduled it and nothing was logged. */
  readonly outcome: LoggedComplianceState | null;
};

export type UseHabitsToday = {
  readonly today: DateString;
  readonly rows: readonly HabitsTodayRow[];
  readonly canWrite: boolean;
};

export function useHabitsToday(): UseHabitsToday {
  const { entries, status } = useLog();
  const { nameOf } = useAreas();

  const tzOffsetMinutes = useMemo(() => -new Date().getTimezoneOffset(), []);
  const today = useMemo<DateString>(
    () =>
      dayAt(new Date().toISOString(), tzOffsetMinutes, DEFAULT_DAY_BOUNDARY_HOUR),
    [tzOffsetMinutes],
  );

  const plans = useMemo<readonly HabitPlan[]>(
    () => foldLog({ empty: emptyHabitFold(), apply: applyHabitEntry }, entries),
    [entries],
  );

  const rows = useMemo<readonly HabitsTodayRow[]>(() => {
    const window = complianceWindow(today);
    return plans
      .filter((plan) => habitIsDue(plan, today, tzOffsetMinutes))
      .map((plan) => {
        const logged = plan.habit.compliance.find((each) => each.day === today)?.state;
        return {
          plan,
          compliance: habitCompliance(plan, window, tzOffsetMinutes),
          areaName: nameOf(plan.habit.area_id),
          outcome: logged === undefined || logged === 'missed' ? null : logged,
        };
      })
      .sort((a, b) => a.plan.habit.name.localeCompare(b.plan.habit.name));
  }, [nameOf, plans, today, tzOffsetMinutes]);

  return { today, rows, canWrite: status === 'ready' };
}
