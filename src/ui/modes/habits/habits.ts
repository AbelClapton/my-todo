import { cadenceSchedules } from '@/domain/cadence';
import { addDays, localDayOf } from '@/domain/day';
import type { Cadence, HabitTarget, Weekday } from '@/domain/events/habit';
import type { DateString } from '@/domain/ids';

import type { ComplianceWindow } from '@/projections/habit-compliance';
import { countCells, type ComplianceCell } from '@/projections/habit-cells';
import type { HabitPlan } from '@/projections/habit-fold';

/**
 * The Habits mode's copy and date arithmetic. The compliance *cells* live in the
 * projection layer (`projections/habit-cells.ts`), because the streak projection
 * walks the same days.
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

/** A target as a person reads it: `8 cups`, or `8 times` with no unit. */
export function targetLabel(target: HabitTarget): string {
  return target.unit === undefined ? `${target.count} times` : `${target.count} ${target.unit}`;
}

/** The stepper's own progress: `3/8`. */
export function progressLabel(count: number, target: HabitTarget): string {
  return `${count}/${target.count}`;
}

/**
 * Parses the form's two target inputs. `undefined` is "no target" — a plain
 * check; `null` is an invalid entry, so a unit without a count cannot silently
 * create a binary habit (ADR 0040).
 */
export function targetFromInput(
  countText: string,
  unitText: string,
): HabitTarget | null | undefined {
  const count = countText.trim();
  const unit = unitText.trim();
  if (count === '') {
    return unit === '' ? undefined : null;
  }
  const parsed = Number(count);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 99) {
    return null;
  }
  return { count: parsed, ...(unit === '' ? {} : { unit }) };
}

/** Whether two targets say the same thing, including a missing one. */
export function targetsEqual(a: HabitTarget | undefined, b: HabitTarget | undefined): boolean {
  if (a === undefined || b === undefined) {
    return a === b;
  }
  return a.count === b.count && a.unit === b.unit;
}

/**
 * The row's metadata line, in the doc's order: `Cadence · Area · target ·
 * minimum`, with the optional parts left out when absent.
 */
export function habitMetaLabel(
  cadence: Cadence,
  areaName: string,
  target?: HabitTarget,
  minimumViable?: string,
): string {
  return [
    cadenceLabel(cadence),
    areaName,
    ...(target === undefined ? [] : [targetLabel(target)]),
    ...(minimumViable === undefined ? [] : [minimumViable]),
  ].join(' · ');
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

/** Archived habits stop appearing in Today and All (`05-modules/habits.md` §Archival). */
export function habitIsDue(plan: HabitPlan, today: DateString, tzOffsetMinutes: number): boolean {
  return (
    plan.habit.state === 'active' &&
    cadenceSchedules(plan.habit.cadence, localDayOf(plan.created_at, tzOffsetMinutes), today)
  );
}

/** The strip's accessible name — a 90-cell graphic needs a sentence, not 90 labels. */
export function cellsLabel(cells: readonly ComplianceCell[], window: ComplianceWindow): string {
  const { done, skipped, missed, partial } = countCells(cells);
  const range = `${window.from} to ${window.to}`;
  const scheduled = cells.length === 1 ? '1 scheduled day' : `${cells.length} scheduled days`;
  return `${range}: ${scheduled}, ${done} done, ${skipped} skipped, ${missed} missed, ${partial} partial.`;
}
