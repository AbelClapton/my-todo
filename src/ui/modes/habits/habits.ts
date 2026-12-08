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

/** Archived habits stop appearing in Today and All (`05-modules/habits.md` §Archival). */
export function habitIsDue(plan: HabitPlan, today: DateString, tzOffsetMinutes: number): boolean {
  return (
    plan.habit.state === 'active' &&
    cadenceSchedules(plan.habit.cadence, localDayOf(plan.created_at, tzOffsetMinutes), today)
  );
}
