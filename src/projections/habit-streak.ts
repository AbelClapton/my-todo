import { localDayOf } from '@/domain/day';
import type { LogEntry } from '@/domain/events';
import type { DateString } from '@/domain/ids';

import { foldLog, type Fold } from './framework';
import { complianceCells, type ComplianceCell } from './habit-cells';
import { applyHabitEntry, type HabitPlan } from './habit-fold';

/**
 * `habit_streak` — current and longest streak for a habit
 * (`02-architecture/projections.md`).
 *
 * **Streaks are a display variant; compliance is the canonical measure**
 * (`05-modules/habits.md` §Streaks). Two rules make the number mean what the doc
 * says:
 *
 * - A streak counts **scheduled** days with a full, minimum or repair entry.
 *   Skips are excluded and do not break it — *"Skipping is not failing"* — and a
 *   missed or **partial** scheduled day does break it (ADR 0040: a day short of
 *   its target is not compliance).
 * - **Today is still in progress.** A scheduled day with nothing logged yet is
 *   not a broken streak until the Day ends (ADR 0027), so the walk starts at the
 *   previous scheduled day when today has no entry. A partial day today is also
 *   still in progress, for the same reason. Otherwise every streak would read zero
 *   each morning.
 */
export type HabitStreakParams = {
  readonly habit_id: string;
  /** The Day the current streak is measured to. */
  readonly today: DateString;
  readonly tz_offset_minutes?: number;
};

export type HabitStreak = {
  readonly habit_id: string;
  readonly current: number;
  readonly longest: number;
};

export type HabitStreakState = {
  readonly habits: readonly HabitPlan[];
};

export function emptyHabitStreak(): HabitStreakState {
  return { habits: [] };
}

export const habitStreakFold: Fold<HabitStreakState> = {
  empty: emptyHabitStreak(),
  apply: (state, entry) => ({ habits: applyHabitEntry(state.habits, entry) }),
};

function streaksFrom(
  cells: readonly ComplianceCell[],
  today: DateString,
): { readonly current: number; readonly longest: number } {
  const incomplete = (state: ComplianceCell['state']): boolean =>
    state === 'missed' || state === 'partial';

  let longest = 0;
  let run = 0;
  for (const cell of cells) {
    if (cell.state === 'skipped') {
      continue;
    }
    if (incomplete(cell.state)) {
      run = 0;
      continue;
    }
    run += 1;
    longest = Math.max(longest, run);
  }

  let index = cells.length - 1;
  const last = cells[index];
  if (last !== undefined && last.day === today && incomplete(last.state)) {
    index -= 1;
  }

  let current = 0;
  for (; index >= 0; index -= 1) {
    const cell = cells[index];
    if (cell === undefined) {
      break;
    }
    if (cell.state === 'skipped') {
      continue;
    }
    if (incomplete(cell.state)) {
      break;
    }
    current += 1;
  }

  return { current, longest };
}

/** One habit's streak, for a screen that has already folded the log. */
export function habitStreakFor(
  plan: HabitPlan,
  today: DateString,
  tzOffsetMinutes: number,
): HabitStreak {
  const createdAt = localDayOf(plan.created_at, tzOffsetMinutes);
  const cells = complianceCells(plan, { from: createdAt, to: today }, tzOffsetMinutes);
  return { habit_id: plan.habit.id, ...streaksFrom(cells, today) };
}

export function computeHabitStreak(
  entries: readonly LogEntry[],
  params: HabitStreakParams,
): HabitStreak {
  const state = foldLog(habitStreakFold, entries);
  const plan = state.habits.find((candidate) => candidate.habit.id === params.habit_id);
  if (plan === undefined) {
    return { habit_id: params.habit_id, current: 0, longest: 0 };
  }
  return habitStreakFor(plan, params.today, params.tz_offset_minutes ?? 0);
}
