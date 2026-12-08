import type { ComplianceState } from '@/domain/atoms/habit';
import { cadenceSchedules } from '@/domain/cadence';
import { localDayOf, addDays } from '@/domain/day';
import type { Cadence, Weekday } from '@/domain/events/habit';
import type { DateString } from '@/domain/ids';

import type { ComplianceWindow } from '@/projections/habit-compliance';
import type { HabitPlan } from '@/projections/habit-fold';

/**
 * The Habits mode's copy and arithmetic, apart from its screens.
 *
 * The row's cadence line is specified as *"Cadence · area"*
 * (`05-modules/habits.md` §The habit row), so the label is data, not decoration:
 * a weekly habit on Mondays must read `Mon`, not `Weekly`.
 */

const WEEKDAY_LABELS: Readonly<Record<Weekday, string>> = {
  mon: 'Mon',
  tue: 'Tue',
  wed: 'Wed',
  thu: 'Thu',
  fri: 'Fri',
  sat: 'Sat',
  sun: 'Sun',
};

/** Every weekday, in the order the cadence union lists them. */
export const WEEKDAYS: readonly Weekday[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

export function weekdayLabel(day: Weekday): string {
  return WEEKDAY_LABELS[day];
}

export function cadenceLabel(cadence: Cadence): string {
  switch (cadence.type) {
    case 'daily':
      return 'Daily';
    case 'weekly':
      return cadence.days.map(weekdayLabel).join(', ');
    case 'interval':
      if (cadence.every === 1) {
        return cadence.unit === 'day' ? 'Every day' : 'Every week';
      }
      return `Every ${cadence.every} ${cadence.unit}s`;
  }
}

/** The row's denominator: the last 28 days, ending on the Day being read. */
export const COMPLIANCE_WINDOW_DAYS = 28;

export function complianceWindow(today: DateString): ComplianceWindow {
  return { from: addDays(today, -(COMPLIANCE_WINDOW_DAYS - 1)), to: today };
}

/** The window selector's arithmetic: `7`, `30` and `90` days ending today. */
export function windowOf(days: number, today: DateString): ComplianceWindow {
  return { from: addDays(today, -(Math.max(1, days) - 1)), to: today };
}

/**
 * One cell per day the cadence **actually scheduled** in the window
 * (`05-modules/habits.md` §Compliance chart: *"Colour the due days only, or the
 * chart is mostly noise that reads as failure."*).
 *
 * `missed` is derived here, exactly as the projection derives it: a scheduled day
 * with no entry. Days before the habit existed are not cells.
 */
export type ComplianceCell = {
  readonly day: DateString;
  readonly state: ComplianceState;
};

export function complianceCells(
  plan: HabitPlan,
  window: ComplianceWindow,
  tzOffsetMinutes: number,
): readonly ComplianceCell[] {
  const createdAt = localDayOf(plan.created_at, tzOffsetMinutes);
  const from = createdAt > window.from ? createdAt : window.from;
  if (from > window.to) {
    return [];
  }

  const logged = new Map(plan.habit.compliance.map((entry) => [entry.day, entry.state]));
  const cells: ComplianceCell[] = [];
  for (let day = from; day <= window.to; day = addDays(day, 1)) {
    if (!cadenceSchedules(plan.habit.cadence, createdAt, day)) {
      continue;
    }
    cells.push({ day, state: logged.get(day) ?? 'missed' });
  }
  return cells;
}

/** What a strip's cells mean, in the order the counts are read. */
export type CellCounts = {
  readonly done: number;
  readonly skipped: number;
  readonly missed: number;
};

export function countCells(cells: readonly ComplianceCell[]): CellCounts {
  let done = 0;
  let skipped = 0;
  let missed = 0;
  for (const cell of cells) {
    if (cell.state === 'skipped') {
      skipped += 1;
    } else if (cell.state === 'missed') {
      missed += 1;
    } else {
      done += 1;
    }
  }
  return { done, skipped, missed };
}

/** The strip's accessible name — a 90-cell graphic needs a sentence, not 90 labels. */
export function cellsLabel(cells: readonly ComplianceCell[], window: ComplianceWindow): string {
  const { done, skipped, missed } = countCells(cells);
  const range = `${window.from} to ${window.to}`;
  const scheduled = cells.length === 1 ? '1 scheduled day' : `${cells.length} scheduled days`;
  return `${range}: ${scheduled}, ${done} done, ${skipped} skipped, ${missed} missed.`;
}

/** Archived habits stop appearing in Today and All (`05-modules/habits.md` §Archival). */
export function habitIsDue(plan: HabitPlan, today: DateString, tzOffsetMinutes: number): boolean {
  return (
    plan.habit.state === 'active' &&
    cadenceSchedules(plan.habit.cadence, localDayOf(plan.created_at, tzOffsetMinutes), today)
  );
}
