import { describe, expect, it } from 'vitest';

import type { Habit, LoggedComplianceState } from '@/domain/atoms/habit';
import type { DateString } from '@/domain/ids';
import { INBOX_AREA_ID } from '@/domain/layers/area';
import { createTestLog, taskIdFor } from '@/test-support/log';

import { computeHabitStreak, habitStreakFor } from './habit-streak';
import type { HabitPlan } from './habit-fold';

const HABIT = taskIdFor(30);
const TODAY = '2026-09-28' as DateString;

function plan(
  compliance: readonly { readonly day: string; readonly state: LoggedComplianceState }[],
  overrides: Partial<Habit> = {},
  createdAt = '2026-09-01T09:00:00.000Z',
): HabitPlan {
  const habit: Habit = {
    id: HABIT,
    name: 'Meditate',
    cadence: { type: 'daily' },
    area_id: INBOX_AREA_ID,
    state: 'active',
    compliance: compliance.map((entry) => ({ day: entry.day as DateString, state: entry.state })),
    ...overrides,
  };
  return { habit, created_at: createdAt };
}

describe('habit_streak', () => {
  it('counts consecutive days done, at any of the three done versions', () => {
    const streak = habitStreakFor(
      plan([
        { day: '2026-09-26', state: 'done_full' },
        { day: '2026-09-27', state: 'done_minimum' },
        { day: '2026-09-28', state: 'done_repair' },
      ]),
      TODAY,
      0,
    );

    expect(streak).toEqual({ habit_id: HABIT, current: 3, longest: 3 });
  });

  it('does not count or break on a skip', () => {
    const streak = habitStreakFor(
      plan([
        { day: '2026-09-26', state: 'done_full' },
        { day: '2026-09-27', state: 'skipped' },
        { day: '2026-09-28', state: 'done_full' },
      ]),
      TODAY,
      0,
    );

    // The skip is neither a day of the streak nor a break in it.
    expect(streak.current).toBe(2);
    expect(streak.longest).toBe(2);
  });

  it('breaks on a missed scheduled day', () => {
    const streak = habitStreakFor(
      plan([
        { day: '2026-09-26', state: 'done_full' },
        { day: '2026-09-28', state: 'done_full' },
      ]),
      TODAY,
      0,
    );

    expect(streak.current).toBe(1);
    expect(streak.longest).toBe(1);
  });

  it('leaves today pending rather than reading zero every morning', () => {
    const streak = habitStreakFor(
      plan([
        { day: '2026-09-25', state: 'done_full' },
        { day: '2026-09-26', state: 'done_full' },
        { day: '2026-09-27', state: 'done_full' },
      ]),
      TODAY,
      0,
    );

    expect(streak.current).toBe(3);
    expect(streak.longest).toBe(3);
  });

  it('walks scheduled days only, so a weekly habit is not broken by six quiet days', () => {
    const streak = habitStreakFor(
      plan(
        [{ day: '2026-09-21', state: 'done_full' }],
        { cadence: { type: 'weekly', days: ['mon'] } },
        '2026-09-01T09:00:00.000Z',
      ),
      TODAY,
      0,
    );

    // The Mondays are the 7th, 14th, 21st and 28th; today is still pending.
    expect(streak.current).toBe(1);
    expect(streak.longest).toBe(1);
  });

  it('breaks on a partial scheduled day', () => {
    const streak = habitStreakFor(
      plan([
        { day: '2026-09-26', state: 'done_full' },
        { day: '2026-09-27', state: 'partial' },
        { day: '2026-09-28', state: 'done_full' },
      ]),
      TODAY,
      0,
    );

    // A day short of its target is not compliance, so it does not join the run
    // and it does not carry it across either (ADR 0040).
    expect(streak.current).toBe(1);
    expect(streak.longest).toBe(1);
  });

  it('leaves today partial pending rather than reading a broken streak', () => {
    const streak = habitStreakFor(
      plan([
        { day: '2026-09-26', state: 'done_full' },
        { day: '2026-09-27', state: 'done_full' },
        { day: '2026-09-28', state: 'partial' },
      ]),
      TODAY,
      0,
    );

    expect(streak.current).toBe(2);
    expect(streak.longest).toBe(2);
  });

  it('reports zeros for a habit the log has never seen', async () => {
    const log = createTestLog();
    expect(computeHabitStreak(log.entries(), { habit_id: taskIdFor(99), today: TODAY })).toEqual({
      habit_id: taskIdFor(99),
      current: 0,
      longest: 0,
    });
  });

  it('folds the log when it is given one', async () => {
    const log = createTestLog({ startAt: '2026-09-01T09:00:00.000Z' });
    await log.append({
      type: 'habit.created',
      actor: { type: 'user' },
      payload: {
        habit_id: HABIT,
        name: 'Meditate',
        cadence: { type: 'daily' },
        area_id: INBOX_AREA_ID,
      },
    });
    for (const day of ['2026-09-01', '2026-09-02', '2026-09-03']) {
      await log.append({
        type: 'habit.checked',
        actor: { type: 'user' },
        payload: { habit_id: HABIT, day: day as DateString, version: 'full' },
      });
    }

    expect(
      computeHabitStreak(log.entries(), { habit_id: HABIT, today: '2026-09-03' as DateString }),
    ).toEqual({ habit_id: HABIT, current: 3, longest: 3 });
  });
});
