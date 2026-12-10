import type { ComplianceState, Habit } from '@/domain/atoms/habit';
import { complianceStateForCheck } from '@/domain/atoms/habit';
import type { LogEntry } from '@/domain/events';
import type { DateString, Instant } from '@/domain/ids';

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

/**
 * A counted day's state from its rep count (ADR 0040). A binary habit has no
 * target, so one rep is a full check; a counted one is `partial` until the
 * target is met.
 */
function stateForCount(habit: Habit, count: number): ComplianceState {
  if (habit.target === undefined) {
    return 'done_full';
  }
  return count >= habit.target.count ? 'done_full' : 'partial';
}

/** Replaces the day's entry, keeping the `count` the caller computed. */
function withDay(habit: Habit, day: DateString, state: ComplianceState, count?: number): Habit {
  return {
    ...habit,
    compliance: [
      ...habit.compliance.filter((each) => each.day !== day),
      { day, state, ...(count === undefined ? {} : { count }) },
    ],
  };
}

/**
 * Rebuilds a habit without one optional field. Spreading the field as
 * `undefined` would leave the key present, which `exactOptionalPropertyTypes`
 * forbids and which makes "absent" and "cleared" different states.
 */
function withoutOptional(habit: Habit, key: 'minimum_viable' | 'target'): Habit {
  return {
    id: habit.id,
    name: habit.name,
    cadence: habit.cadence,
    area_id: habit.area_id,
    state: habit.state,
    compliance: habit.compliance,
    ...(key === 'minimum_viable' || habit.minimum_viable === undefined
      ? {}
      : { minimum_viable: habit.minimum_viable }),
    ...(key === 'target' || habit.target === undefined ? {} : { target: habit.target }),
    ...(habit.protocol_id === undefined ? {} : { protocol_id: habit.protocol_id }),
  };
}

export function applyHabitEntry(
  habits: readonly HabitPlan[],
  entry: LogEntry,
): readonly HabitPlan[] {
  switch (entry.type) {
    case 'habit.created': {
      const { habit_id, name, cadence, minimum_viable, target, area_id, protocol_id } =
        entry.payload;
      const habit: Habit = {
        id: habit_id,
        name,
        cadence,
        area_id,
        state: 'active',
        compliance: [],
        ...(minimum_viable === undefined ? {} : { minimum_viable }),
        ...(target === undefined ? {} : { target }),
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
    case 'habit.minimum_changed': {
      const { habit_id, minimum_viable } = entry.payload;
      return patchHabit(habits, habit_id, (habit) =>
        minimum_viable === undefined
          ? withoutOptional(habit, 'minimum_viable')
          : { ...habit, minimum_viable },
      );
    }
    case 'habit.target_changed': {
      const { habit_id, target } = entry.payload;
      return patchHabit(habits, habit_id, (habit) => {
        const next = target === undefined ? withoutOptional(habit, 'target') : { ...habit, target };
        return {
          ...next,
          // The reps are the measure: every logged day is re-read against the
          // new target, so the row and the chart agree the moment it is saved.
          compliance: next.compliance.map((each) =>
            each.count === undefined
              ? each
              : { ...each, state: stateForCount(next, each.count) },
          ),
        };
      });
    }
    case 'habit.reassigned_area':
      return patchHabit(habits, entry.payload.habit_id, (habit) => ({
        ...habit,
        area_id: entry.payload.area_id,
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
      return patchHabit(habits, entry.payload.habit_id, (habit) =>
        withDay(
          habit,
          entry.payload.day,
          complianceStateForCheck(entry.payload.version),
          // A checked counted day is a closed day, so its progress reads the
          // target rather than zero (ADR 0040). The version still records the
          // shape the chart draws.
          habit.target === undefined ? undefined : habit.target.count,
        ),
      );
    case 'habit.unchecked':
      return patchHabit(habits, entry.payload.habit_id, (habit) => ({
        ...habit,
        compliance: habit.compliance.filter((each) => each.day !== entry.payload.day),
      }));
    case 'habit.rep_logged':
      return patchHabit(habits, entry.payload.habit_id, (habit) => {
        const existing = habit.compliance.find((each) => each.day === entry.payload.day);
        const count = (existing?.count ?? 0) + 1;
        return withDay(habit, entry.payload.day, stateForCount(habit, count), count);
      });
    case 'habit.rep_removed':
      return patchHabit(habits, entry.payload.habit_id, (habit) => {
        const existing = habit.compliance.find((each) => each.day === entry.payload.day);
        // A day with no reps logged — including a skipped one — has nothing to
        // remove; the stepper disables its minus button in that state anyway.
        if (existing?.count === undefined) {
          return habit;
        }
        const count = existing.count - 1;
        if (count === 0) {
          return {
            ...habit,
            compliance: habit.compliance.filter((each) => each.day !== entry.payload.day),
          };
        }
        return withDay(habit, entry.payload.day, stateForCount(habit, count), count);
      });
    case 'habit.skipped':
      return patchHabit(habits, entry.payload.habit_id, (habit) =>
        withDay(habit, entry.payload.day, 'skipped'),
      );
    default:
      return habits;
  }
}
