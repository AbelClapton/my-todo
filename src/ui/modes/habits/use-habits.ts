import { useMemo } from 'react';

import type { LoggedComplianceState } from '@/domain/atoms/habit';
import { DEFAULT_DAY_BOUNDARY_HOUR, dayAt } from '@/domain/day';
import type { DateString } from '@/domain/ids';
import { foldLog } from '@/projections/framework';
import { habitCompliance, type HabitCompliance } from '@/projections/habit-compliance';
import { applyHabitEntry, emptyHabitFold, type HabitPlan } from '@/projections/habit-fold';

import { useAreas, type AreaOption } from '@/ui/data/use-areas';
import { useLog } from '@/ui/data/use-log';

import { complianceWindow, habitIsDue } from './habits';

/**
 * What the Habits mode reads (`05-modules/habits.md` §Scopes).
 *
 * - **Today** — habits the cadence schedules today, each with its logged state,
 *   because that is where the checkbox lives.
 * - **All** — every active habit, grouped by Area, and **no checkbox**: a check
 *   in All would land on a day the cadence did not schedule, and the denominator
 *   is the scheduled days, so checking an off day would read above 100%.
 *
 * Both scopes fold the log **once** and ask each row its own compliance window
 * (`projections/habit-compliance.ts` is split for this).
 */
export type HabitRow = {
  readonly plan: HabitPlan;
  readonly compliance: HabitCompliance;
  readonly areaName: string;
  /** Today's logged state, or `null` when the cadence scheduled it and nothing was logged. */
  readonly outcome: LoggedComplianceState | null;
};

export type HabitGroup = {
  readonly areaId: string;
  readonly areaName: string;
  readonly rows: readonly HabitRow[];
};

type HabitsBase = {
  readonly today: DateString;
  readonly plans: readonly HabitPlan[];
  readonly areas: readonly AreaOption[];
  readonly nameOf: (areaId: string) => string;
  readonly tzOffsetMinutes: number;
  readonly canWrite: boolean;
};

function useHabitsBase(): HabitsBase {
  const { entries, status } = useLog();
  const { areas, nameOf } = useAreas();

  const tzOffsetMinutes = useMemo(() => -new Date().getTimezoneOffset(), []);
  const today = useMemo<DateString>(
    () => dayAt(new Date().toISOString(), tzOffsetMinutes, DEFAULT_DAY_BOUNDARY_HOUR),
    [tzOffsetMinutes],
  );

  const plans = useMemo<readonly HabitPlan[]>(
    () => foldLog({ empty: emptyHabitFold(), apply: applyHabitEntry }, entries),
    [entries],
  );

  return {
    today,
    plans,
    areas,
    nameOf,
    tzOffsetMinutes,
    canWrite: status === 'ready',
  };
}

function rowFor(
  plan: HabitPlan,
  today: DateString,
  tzOffsetMinutes: number,
  nameOf: (areaId: string) => string,
): HabitRow {
  const logged = plan.habit.compliance.find((each) => each.day === today)?.state;
  return {
    plan,
    compliance: habitCompliance(plan, complianceWindow(today), tzOffsetMinutes),
    areaName: nameOf(plan.habit.area_id),
    outcome: logged === undefined || logged === 'missed' ? null : logged,
  };
}

export type UseHabits = {
  readonly today: DateString;
  /** Today's due habits, in the order the rows are drawn. */
  readonly todayRows: readonly HabitRow[];
  /** Every active habit, grouped by the Area picker's order. */
  readonly groups: readonly HabitGroup[];
  readonly canWrite: boolean;
};

export function useHabits(): UseHabits {
  const { today, plans, areas, nameOf, tzOffsetMinutes, canWrite } = useHabitsBase();

  const todayRows = useMemo<readonly HabitRow[]>(
    () =>
      plans
        .filter((plan) => habitIsDue(plan, today, tzOffsetMinutes))
        .map((plan) => rowFor(plan, today, tzOffsetMinutes, nameOf))
        .sort((a, b) => a.plan.habit.name.localeCompare(b.plan.habit.name)),
    [nameOf, plans, today, tzOffsetMinutes],
  );

  const groups = useMemo<readonly HabitGroup[]>(() => {
    const byArea = new Map<string, HabitRow[]>();
    for (const plan of plans) {
      if (plan.habit.state !== 'active') {
        continue;
      }
      const id = plan.habit.area_id;
      byArea.set(id, [...(byArea.get(id) ?? []), rowFor(plan, today, tzOffsetMinutes, nameOf)]);
    }

    // The order the Area picker uses, so the same list reads the same way twice.
    const order = new Map(areas.map((area, index) => [area.id, index]));
    return [...byArea.entries()]
      .map(([areaId, rows]) => ({
        areaId,
        areaName: nameOf(areaId),
        rows: [...rows].sort((a, b) => a.plan.habit.name.localeCompare(b.plan.habit.name)),
      }))
      .sort(
        (a, b) =>
          (order.get(a.areaId) ?? Number.MAX_SAFE_INTEGER) -
            (order.get(b.areaId) ?? Number.MAX_SAFE_INTEGER) ||
          a.areaName.localeCompare(b.areaName),
      );
  }, [areas, nameOf, plans, today, tzOffsetMinutes]);

  return { today, todayRows, groups, canWrite };
}
