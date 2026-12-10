import { describe, expect, it } from 'vitest';

import type { Cadence, HabitCheckVersion } from '@/domain/events/habit';
import type { DateString } from '@/domain/ids';
import { INBOX_AREA_ID } from '@/domain/layers/area';
import { createTestLog, taskIdFor, type TestLog } from '@/test-support/log';

import { computeHabitCompliance, scheduledDays } from './habit-compliance';
import { foldLog } from './framework';
import { applyHabitEntry, emptyHabitFold } from './habit-fold';

const HABIT = taskIdFor(30);
const user = { type: 'user' } as const;

/** The 28 days ending on the Day under test, which is the window a row prints. */
const WINDOW = { from: '2026-09-01' as DateString, to: '2026-09-28' as DateString };

async function habit(createdDay: string, cadence: Cadence): Promise<TestLog> {
  const log = createTestLog({ startAt: `${createdDay}T09:00:00.000Z` });
  await log.append({
    type: 'habit.created',
    actor: user,
    payload: { habit_id: HABIT, name: 'Meditate', cadence, area_id: INBOX_AREA_ID },
  });
  return log;
}

async function check(
  log: TestLog,
  day: string,
  version: HabitCheckVersion = 'full',
): Promise<void> {
  await log.append({
    type: 'habit.checked',
    actor: user,
    payload: { habit_id: HABIT, day: day as DateString, version },
  });
}

async function skip(log: TestLog, day: string): Promise<void> {
  await log.append({
    type: 'habit.skipped',
    actor: user,
    payload: { habit_id: HABIT, day: day as DateString },
  });
}

async function countedHabit(createdDay: string, count: number): Promise<TestLog> {
  const log = createTestLog({ startAt: `${createdDay}T09:00:00.000Z` });
  await log.append({
    type: 'habit.created',
    actor: user,
    payload: {
      habit_id: HABIT,
      name: 'Drink water',
      cadence: { type: 'daily' },
      area_id: INBOX_AREA_ID,
      target: { count, unit: 'cups' },
    },
  });
  return log;
}

async function rep(log: TestLog, day: string): Promise<void> {
  await log.append({
    type: 'habit.rep_logged',
    actor: user,
    payload: { habit_id: HABIT, day: day as DateString },
  });
}

async function removeRep(log: TestLog, day: string): Promise<void> {
  await log.append({
    type: 'habit.rep_removed',
    actor: user,
    payload: { habit_id: HABIT, day: day as DateString },
  });
}

function planOf(log: TestLog) {
  return foldLog({ empty: emptyHabitFold(), apply: applyHabitEntry }, log.entries()).find(
    (plan) => plan.habit.id === HABIT,
  );
}

describe('habit_compliance', () => {
  it('caps the denominator at the habit’s creation date', async () => {
    // Created on the 19th, so a 28-day window has ten scheduled days, not 28.
    const log = await habit('2026-09-19', { type: 'daily' });
    const compliance = computeHabitCompliance(log.entries(), { habit_id: HABIT, window: WINDOW });

    expect(compliance.scheduled).toBe(10);
    expect(compliance.missed).toBe(10);
    expect(compliance.full + compliance.minimum + compliance.repair + compliance.skipped).toBe(0);
  });

  it('counts the days the cadence actually schedules, not calendar days', async () => {
    const log = await habit('2026-08-31', { type: 'weekly', days: ['mon'] });

    // Four Mondays fall in 1–28 September 2026: the 7th, 14th, 21st and 28th.
    expect(scheduledDays({ type: 'weekly', days: ['mon'] }, '2026-08-31', WINDOW)).toBe(4);
    const compliance = computeHabitCompliance(log.entries(), { habit_id: HABIT, window: WINDOW });
    expect(compliance.scheduled).toBe(4);
    expect(compliance.missed).toBe(4);
  });

  it('counts a fortnightly interval from creation', async () => {
    // Created on the 1st, so the 1st, 15th and 29th are due; the window ends on
    // the 28th, which leaves two.
    expect(scheduledDays({ type: 'interval', every: 2, unit: 'week' }, '2026-09-01', WINDOW)).toBe(
      2,
    );
  });

  it('separates full, minimum, repair and skip, and derives the rest as missed', async () => {
    const log = await habit('2026-09-01', { type: 'daily' });
    await check(log, '2026-09-01');
    await check(log, '2026-09-02');
    await check(log, '2026-09-03', 'minimum');
    await check(log, '2026-09-04', 'repair');
    await skip(log, '2026-09-05');

    expect(
      computeHabitCompliance(log.entries(), { habit_id: HABIT, window: WINDOW }),
    ).toMatchObject({
      full: 2,
      minimum: 1,
      repair: 1,
      skipped: 1,
      scheduled: 28,
      // 28 scheduled − 5 days with an entry. A skip is not a miss: it has one.
      missed: 23,
    });
  });

  it('forgets a day that was unchecked', async () => {
    const log = await habit('2026-09-01', { type: 'daily' });
    await check(log, '2026-09-10');
    await log.append({
      type: 'habit.unchecked',
      actor: user,
      payload: { habit_id: HABIT, day: '2026-09-10' as DateString },
    });

    const compliance = computeHabitCompliance(log.entries(), { habit_id: HABIT, window: WINDOW });
    expect(compliance.full).toBe(0);
    expect(compliance.missed).toBe(28);
  });

  it('ignores entries outside the window', async () => {
    const log = await habit('2026-08-01', { type: 'daily' });
    await check(log, '2026-08-15');
    await check(log, '2026-09-15');

    expect(
      computeHabitCompliance(log.entries(), { habit_id: HABIT, window: WINDOW }),
    ).toMatchObject({ full: 1, missed: 27 });
  });

  it('reports zeros for a habit the log has never seen', async () => {
    const missing = taskIdFor(99);
    const log = createTestLog();

    expect(computeHabitCompliance(log.entries(), { habit_id: missing, window: WINDOW })).toEqual({
      habit_id: missing,
      full: 0,
      minimum: 0,
      repair: 0,
      partial: 0,
      skipped: 0,
      missed: 0,
      scheduled: 0,
    });
  });
});

describe('counted habits', () => {
  it('is partial until the target is met, then full', async () => {
    const log = await countedHabit('2026-09-01', 3);
    await rep(log, '2026-09-01');
    await rep(log, '2026-09-01');

    expect(
      computeHabitCompliance(log.entries(), { habit_id: HABIT, window: WINDOW }),
    ).toMatchObject({ full: 0, partial: 1, missed: 27, scheduled: 28 });

    await rep(log, '2026-09-01');
    expect(
      computeHabitCompliance(log.entries(), { habit_id: HABIT, window: WINDOW }),
    ).toMatchObject({ full: 1, partial: 0, missed: 27 });
  });

  it('returns a day to missed when its last rep is removed', async () => {
    const log = await countedHabit('2026-09-01', 3);
    await rep(log, '2026-09-01');
    await removeRep(log, '2026-09-01');

    expect(
      computeHabitCompliance(log.entries(), { habit_id: HABIT, window: WINDOW }),
    ).toMatchObject({ full: 0, partial: 0, missed: 28 });
    expect(planOf(log)?.habit.compliance).toEqual([]);
  });

  it('never removes a day below zero reps', async () => {
    const log = await countedHabit('2026-09-01', 3);
    await removeRep(log, '2026-09-01');

    expect(
      computeHabitCompliance(log.entries(), { habit_id: HABIT, window: WINDOW }),
    ).toMatchObject({ partial: 0, missed: 28 });
  });

  it('closes a checked day at its target, whatever version was logged', async () => {
    const log = await countedHabit('2026-09-01', 3);
    await check(log, '2026-09-01', 'minimum');

    expect(planOf(log)?.habit.compliance).toEqual([
      { day: '2026-09-01', state: 'done_minimum', count: 3 },
    ]);
  });

  it('replaces a skip when the first rep is logged', async () => {
    const log = await countedHabit('2026-09-01', 3);
    await skip(log, '2026-09-01');
    await rep(log, '2026-09-01');

    expect(planOf(log)?.habit.compliance).toEqual([
      { day: '2026-09-01', state: 'partial', count: 1 },
    ]);
  });
});
