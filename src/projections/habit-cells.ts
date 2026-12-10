import type { ComplianceState } from '@/domain/atoms/habit';
import { cadenceSchedules } from '@/domain/cadence';
import { addDays, localDayOf } from '@/domain/day';
import type { DateString } from '@/domain/ids';

import type { ComplianceWindow } from './habit-compliance';
import type { HabitPlan } from './habit-fold';

/**
 * One cell per day the cadence **actually scheduled** in the window
 * (`05-modules/habits.md` §Compliance chart: *"Colour the due days only, or the
 * chart is mostly noise that reads as failure."*).
 *
 * It lives in the projection layer because two readers need the same answer — the
 * History strip and the streak walk — and a streak computed over calendar days
 * instead of scheduled ones is the bug the doc's denominator exists to prevent.
 *
 * `missed` is derived here, exactly as `habit_compliance` derives it: a scheduled
 * day with no entry. Days before the habit existed are not cells.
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
  readonly partial: number;
};

export function countCells(cells: readonly ComplianceCell[]): CellCounts {
  let done = 0;
  let skipped = 0;
  let missed = 0;
  let partial = 0;
  for (const cell of cells) {
    if (cell.state === 'skipped') {
      skipped += 1;
    } else if (cell.state === 'missed') {
      missed += 1;
    } else if (cell.state === 'partial') {
      partial += 1;
    } else {
      done += 1;
    }
  }
  return { done, skipped, missed, partial };
}
