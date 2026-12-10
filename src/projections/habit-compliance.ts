import { cadenceSchedules } from '@/domain/cadence';
import { addDays, localDayOf } from '@/domain/day';
import type { LogEntry } from '@/domain/events';
import type { DateString } from '@/domain/ids';

import { foldLog, type Fold } from './framework';
import { applyHabitEntry, type HabitPlan } from './habit-fold';

/**
 * `habit_compliance` — per habit, over a window
 * (`02-architecture/projections.md` §The named projections).
 *
 * Counts are the canonical measure; streaks are a display variant computed from
 * the same entries (`habit_streak`, later). **The denominator is not calendar
 * days**: `scheduled_days_for(habit, window)` is the days the *cadence* actually
 * scheduled, capped at the window and beginning on the habit's creation date
 * (`05-modules/habits.md` §The habit row). A habit created ten days ago cannot
 * read "18/28", and a Mondays-only habit has four due days in twenty-eight.
 *
 * `missed` is derived, never logged: the scheduled days with no entry at all.
 */

export type ComplianceWindow = {
  readonly from: DateString;
  readonly to: DateString;
};

export type HabitComplianceParams = {
  readonly habit_id: string;
  readonly window: ComplianceWindow;
  /** Needed only to place `created_at` on a local Day. Defaults to UTC. */
  readonly tz_offset_minutes?: number;
};

export type HabitCompliance = {
  readonly habit_id: string;
  readonly full: number;
  readonly minimum: number;
  readonly repair: number;
  readonly partial: number;
  readonly skipped: number;
  readonly missed: number;
  /** The window's scheduled days, which is the denominator a row prints. */
  readonly scheduled: number;
};

export type HabitComplianceState = {
  readonly habits: readonly HabitPlan[];
};

export function emptyHabitCompliance(): HabitComplianceState {
  return { habits: [] };
}

export const habitComplianceFold: Fold<HabitComplianceState> = {
  empty: emptyHabitCompliance(),
  apply: (state, entry) => ({ habits: applyHabitEntry(state.habits, entry) }),
};

/** The window's scheduled days, counted from the later of the window and creation. */
export function scheduledDays(
  cadence: HabitPlan['habit']['cadence'],
  createdAt: DateString,
  window: ComplianceWindow,
): number {
  const from = createdAt > window.from ? createdAt : window.from;
  if (from > window.to) {
    return 0;
  }

  let scheduled = 0;
  for (let day = from; day <= window.to; day = addDays(day, 1)) {
    if (cadenceSchedules(cadence, createdAt, day)) {
      scheduled += 1;
    }
  }
  return scheduled;
}

/**
 * One habit's compliance. Split from the `compute` below so a list can fold the
 * log once and ask each row its own window, rather than folding per row.
 */
export function habitCompliance(
  plan: HabitPlan,
  window: ComplianceWindow,
  tzOffsetMinutes: number,
): HabitCompliance {
  const { habit } = plan;
  const createdAt = localDayOf(plan.created_at, tzOffsetMinutes);
  const inWindow = habit.compliance.filter(
    (entry) => entry.day >= window.from && entry.day <= window.to,
  );
  const count = (state: string): number => inWindow.filter((entry) => entry.state === state).length;

  const full = count('done_full');
  const minimum = count('done_minimum');
  const repair = count('done_repair');
  const partial = count('partial');
  const skipped = count('skipped');
  const scheduled = scheduledDays(habit.cadence, createdAt, window);

  // A check can land on a day the cadence did not schedule (capture, the Day
  // view before a cadence's first due day). Scheduled is the denominator, so the
  // derived count floors at zero rather than going negative. A partial day has
  // an entry and is not a miss, but it is not compliance either (ADR 0040).
  const missed = Math.max(0, scheduled - (full + minimum + repair + partial + skipped));

  return { habit_id: habit.id, full, minimum, repair, partial, skipped, missed, scheduled };
}

export function computeHabitCompliance(
  entries: readonly LogEntry[],
  params: HabitComplianceParams,
): HabitCompliance {
  const state = foldLog(habitComplianceFold, entries);
  const plan = state.habits.find((candidate) => candidate.habit.id === params.habit_id);
  if (plan === undefined) {
    return {
      habit_id: params.habit_id,
      full: 0,
      minimum: 0,
      repair: 0,
      partial: 0,
      skipped: 0,
      missed: 0,
      scheduled: 0,
    };
  }
  return habitCompliance(plan, params.window, params.tz_offset_minutes ?? 0);
}
