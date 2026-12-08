import type { Habit } from '@/domain/atoms/habit';
import { complianceStateForCheck } from '@/domain/atoms/habit';
import type { LogEntry } from '@/domain/events';
import type { Instant } from '@/domain/ids';

/**
 * The Habit fold, shared by every projection that reads habits.
 *
 * It lives here rather than inside `day_view` because a second projection now
 * reads the same state (`habit_compliance`), and two folds would be two answers
 * to "what has this habit done" — the reason `task-fold.ts` exists.
 *
 * `missed` is never logged, so it is never folded: it is a scheduled day with no
 * entry, which only a projection holding the cadence and the window can derive.
 */

/** A habit plus the one fact the atom does not carry: when it started. */
export type HabitPlan = {
  readonly habit: Habit;
  /** The creation entry's timestamp; its local Day anchors an `interval` cadence. */
  readonly created_at: Instant;
};

export function emptyHabitFold(): readonly HabitPlan[] {
  return [];
}

function patchHabit(
  habits: readonly HabitPlan[],
  habitId: string,
  patch: (habit: Habit) => Habit,
): readonly HabitPlan[] {
  return habits.map((plan) =>
    plan.habit.id === habitId ? { ...plan, habit: patch(plan.habit) } : plan,
  );
}

export function applyHabitEntry(
  habits: readonly HabitPlan[],
  entry: LogEntry,
): readonly HabitPlan[] {
  switch (entry.type) {
    case 'habit.created': {
      const { habit_id, name, cadence, minimum_viable, area_id, protocol_id } = entry.payload;
      const habit: Habit = {
        id: habit_id,
        name,
        cadence,
        area_id,
        state: 'active',
        compliance: [],
        ...(minimum_viable === undefined ? {} : { minimum_viable }),
        ...(protocol_id === undefined ? {} : { protocol_id }),
      };
      return [...habits, { habit, created_at: entry.timestamp }];
    }
    case 'habit.renamed':
      return patchHabit(habits, entry.payload.habit_id, (habit) => ({
        ...habit,
        name: entry.payload.name,
      }));
    case 'habit.cadence_changed':
      return patchHabit(habits, entry.payload.habit_id, (habit) => ({
        ...habit,
        cadence: entry.payload.cadence,
      }));
    case 'habit.minimum_changed':
      return patchHabit(habits, entry.payload.habit_id, (habit) => ({
        ...habit,
        minimum_viable: entry.payload.minimum_viable,
      }));
    case 'habit.archived':
      return patchHabit(habits, entry.payload.habit_id, (habit) => ({
        ...habit,
        state: 'archived',
      }));
    case 'habit.unarchived':
      return patchHabit(habits, entry.payload.habit_id, (habit) => ({
        ...habit,
        state: 'active',
      }));
    case 'habit.checked':
      return patchHabit(habits, entry.payload.habit_id, (habit) => ({
        ...habit,
        compliance: [
          ...habit.compliance.filter((each) => each.day !== entry.payload.day),
          { day: entry.payload.day, state: complianceStateForCheck(entry.payload.version) },
        ],
      }));
    case 'habit.unchecked':
      return patchHabit(habits, entry.payload.habit_id, (habit) => ({
        ...habit,
        compliance: habit.compliance.filter((each) => each.day !== entry.payload.day),
      }));
    case 'habit.skipped':
      return patchHabit(habits, entry.payload.habit_id, (habit) => ({
        ...habit,
        compliance: [
          ...habit.compliance.filter((each) => each.day !== entry.payload.day),
          { day: entry.payload.day, state: 'skipped' },
        ],
      }));
    default:
      return habits;
  }
}
