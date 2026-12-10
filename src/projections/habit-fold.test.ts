import { describe, expect, it } from 'vitest';

import type { DateString } from '@/domain/ids';
import { BUILT_IN_AREA_IDS, INBOX_AREA_ID } from '@/domain/layers/area';
import { createTestLog, taskIdFor, type TestLog } from '@/test-support/log';

import { foldLog } from './framework';
import { applyHabitEntry, emptyHabitFold, type HabitPlan } from './habit-fold';

const HABIT = taskIdFor(40);
const user = { type: 'user' } as const;

async function created(): Promise<TestLog> {
  const log = createTestLog({ startAt: '2026-09-01T09:00:00.000Z' });
  await log.append({
    type: 'habit.created',
    actor: user,
    payload: {
      habit_id: HABIT,
      name: 'Drink water',
      cadence: { type: 'daily' },
      minimum_viable: '1 cup',
      target: { count: 8, unit: 'cups' },
      area_id: INBOX_AREA_ID,
    },
  });
  return log;
}

function planOf(log: TestLog): HabitPlan | undefined {
  return foldLog({ empty: emptyHabitFold(), apply: applyHabitEntry }, log.entries()).find(
    (plan) => plan.habit.id === HABIT,
  );
}

async function rep(log: TestLog, day: string, times: number): Promise<void> {
  for (let index = 0; index < times; index += 1) {
    await log.append({
      type: 'habit.rep_logged',
      actor: user,
      payload: { habit_id: HABIT, day: day as DateString },
    });
  }
}

describe('habit edits', () => {
  it('applies a rename, a cadence change, and a move to another Area', async () => {
    const log = await created();

    await log.append({
      type: 'habit.renamed',
      actor: user,
      payload: { habit_id: HABIT, name: 'Hydrate' },
    });
    await log.append({
      type: 'habit.cadence_changed',
      actor: user,
      payload: { habit_id: HABIT, cadence: { type: 'weekly', days: ['mon', 'thu'] } },
    });
    await log.append({
      type: 'habit.reassigned_area',
      actor: user,
      payload: { habit_id: HABIT, area_id: BUILT_IN_AREA_IDS.health },
    });

    expect(planOf(log)?.habit).toMatchObject({
      name: 'Hydrate',
      cadence: { type: 'weekly', days: ['mon', 'thu'] },
      area_id: BUILT_IN_AREA_IDS.health,
    });
  });

  it('sets and clears the minimum, clearing by omitting the field', async () => {
    const log = await created();

    await log.append({
      type: 'habit.minimum_changed',
      actor: user,
      payload: { habit_id: HABIT, minimum_viable: '1 glass' },
    });
    expect(planOf(log)?.habit.minimum_viable).toBe('1 glass');

    await log.append({
      type: 'habit.minimum_changed',
      actor: user,
      payload: { habit_id: HABIT },
    });
    // Absent, not the empty string: the metadata line has no field to print.
    expect(planOf(log)?.habit.minimum_viable).toBeUndefined();
    expect(planOf(log)?.habit).not.toHaveProperty('minimum_viable');
  });

  it('re-reads a logged day against a new target without changing its reps', async () => {
    const log = await created();
    await rep(log, '2026-09-01', 6);
    expect(planOf(log)?.habit.compliance).toEqual([
      { day: '2026-09-01', state: 'partial', count: 6 },
    ]);

    await log.append({
      type: 'habit.target_changed',
      actor: user,
      payload: { habit_id: HABIT, target: { count: 5 } },
    });
    expect(planOf(log)?.habit.compliance).toEqual([
      { day: '2026-09-01', state: 'done_full', count: 6 },
    ]);

    await log.append({
      type: 'habit.target_changed',
      actor: user,
      payload: { habit_id: HABIT, target: { count: 10 } },
    });
    expect(planOf(log)?.habit.compliance).toEqual([
      { day: '2026-09-01', state: 'partial', count: 6 },
    ]);
  });

  it('clears the target, returning the habit to a plain check', async () => {
    const log = await created();
    await rep(log, '2026-09-01', 1);

    await log.append({
      type: 'habit.target_changed',
      actor: user,
      payload: { habit_id: HABIT },
    });

    expect(planOf(log)?.habit.target).toBeUndefined();
    expect(planOf(log)?.habit).not.toHaveProperty('target');
    // With no target, a rep is a full check, which is the binary habit's meaning.
    expect(planOf(log)?.habit.compliance).toEqual([
      { day: '2026-09-01', state: 'done_full', count: 1 },
    ]);
  });
});
