import { useMemo } from 'react';

import type { LoggedComplianceState } from '@/domain/atoms/habit';
import { DEFAULT_DAY_BOUNDARY_HOUR, dayAt } from '@/domain/day';
import type { DateString } from '@/domain/ids';
import { foldLog } from '@/projections/framework';
import { complianceCells, type ComplianceCell } from '@/projections/habit-cells';
import {
  habitCompliance,
  type ComplianceWindow,
  type HabitCompliance,
} from '@/projections/habit-compliance';
import { applyHabitEntry, emptyHabitFold, type HabitPlan } from '@/projections/habit-fold';
import { habitStreakFor, type HabitStreak } from '@/projections/habit-streak';

import { useAreas, type AreaOption } from '@/ui/data/use-areas';
import { useLog } from '@/ui/data/use-log';

import { cellsLabel, complianceWindow, habitIsDue, windowOf } from './habits';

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
  /** Today's reps for a counted habit; 0 for a binary one (ADR 0040). */
  readonly count: number;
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
  const entry = plan.habit.compliance.find((each) => each.day === today);
  return {
    plan,
    compliance: habitCompliance(plan, complianceWindow(today), tzOffsetMinutes),
    areaName: nameOf(plan.habit.area_id),
    outcome: entry === undefined || entry.state === 'missed' ? null : entry.state,
    count: entry?.count ?? 0,
  };
}

export type UseHabits = {
  readonly today: DateString;
  /** Today's due habits, in the order the rows are drawn. */
  readonly todayRows: readonly HabitRow[];
  /** Every active habit, grouped by the Area picker's order. */
  readonly groups: readonly HabitGroup[];
  /** Every active habit over the selected window, with its strip. */
  readonly historyRows: readonly HistoryRow[];
  /** The window the history rows were computed over. */
  readonly window: ComplianceWindow;
  readonly canWrite: boolean;
};

/** `days` is one of the selector's lengths; the other shape is a custom range. */
export type HistoryWindowSpec = { readonly days: number } | ComplianceWindow;

export type HistoryRow = HabitRow & {
  readonly cells: readonly ComplianceCell[];
  /** The strip's one-sentence accessible name. */
  readonly label: string;
};

export function useHabits(historyWindow: HistoryWindowSpec = { days: 30 }): UseHabits {
  const { today, plans, areas, nameOf, tzOffsetMinutes, canWrite } = useHabitsBase();

  const windowDays = 'days' in historyWindow ? historyWindow.days : undefined;
  const windowFrom = 'days' in historyWindow ? undefined : historyWindow.from;
  const windowTo = 'days' in historyWindow ? undefined : historyWindow.to;

  const window = useMemo<ComplianceWindow>(
    () =>
      windowDays === undefined
        ? { from: windowFrom ?? today, to: windowTo ?? today }
        : windowOf(windowDays, today),
    [today, windowDays, windowFrom, windowTo],
  );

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

  const historyRows = useMemo<readonly HistoryRow[]>(
    () =>
      plans
        .filter((plan) => plan.habit.state === 'active')
        .map((plan) => {
          const cells = complianceCells(plan, window, tzOffsetMinutes);
          const entry = plan.habit.compliance.find((each) => each.day === today);
          return {
            plan,
            compliance: habitCompliance(plan, window, tzOffsetMinutes),
            areaName: nameOf(plan.habit.area_id),
            outcome: entry === undefined || entry.state === 'missed' ? null : entry.state,
            count: entry?.count ?? 0,
            cells,
            label: cellsLabel(cells, window),
          };
        })
        .sort((a, b) => a.plan.habit.name.localeCompare(b.plan.habit.name)),
    [nameOf, plans, today, tzOffsetMinutes, window],
  );

  return { today, todayRows, groups, historyRows, window, canWrite };
}

export type HabitDetail = {
  readonly today: DateString;
  readonly plan: HabitPlan | undefined;
  readonly areaName: string;
  /** The last 28 days, which is what the detail draws. */
  readonly window: ComplianceWindow;
  readonly compliance: HabitCompliance | undefined;
  readonly cells: readonly ComplianceCell[];
  readonly label: string;
  readonly streak: HabitStreak | undefined;
  readonly canWrite: boolean;
};

export function useHabitDetail(habitId: string): HabitDetail {
  const { today, plans, nameOf, tzOffsetMinutes, canWrite } = useHabitsBase();

  return useMemo<HabitDetail>(() => {
    const plan = plans.find((candidate) => candidate.habit.id === habitId);
    const window = complianceWindow(today);
    if (plan === undefined) {
      return {
        today,
        plan: undefined,
        areaName: '',
        window,
        compliance: undefined,
        cells: [],
        label: '',
        streak: undefined,
        canWrite,
      };
    }
    const cells = complianceCells(plan, window, tzOffsetMinutes);
    return {
      today,
      plan,
      areaName: nameOf(plan.habit.area_id),
      window,
      compliance: habitCompliance(plan, window, tzOffsetMinutes),
      cells,
      label: cellsLabel(cells, window),
      streak: habitStreakFor(plan, today, tzOffsetMinutes),
      canWrite,
    };
  }, [canWrite, habitId, nameOf, plans, today, tzOffsetMinutes]);
}
