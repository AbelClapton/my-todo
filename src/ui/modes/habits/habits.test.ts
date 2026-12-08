import { describe, expect, it } from 'vitest';

import type { Habit } from '@/domain/atoms/habit';
import type { DateString } from '@/domain/ids';
import { INBOX_AREA_ID } from '@/domain/layers/area';
import type { HabitPlan } from '@/projections/habit-fold';

import { cadenceLabel, cellsLabel, complianceWindow, habitIsDue, windowOf } from './habits';

function plan(overrides: Partial<Habit> = {}, createdAt = '2026-09-01T09:00:00.000Z'): HabitPlan {
  const habit: Habit = {
    id: '01J0HABIT00000000000000001',
    name: 'Meditate',
    cadence: { type: 'daily' },
    area_id: INBOX_AREA_ID,
    state: 'active',
    compliance: [],
    ...overrides,
  };
  return { habit, created_at: createdAt };
}

const TODAY = '2026-09-28' as DateString;

describe('cadenceLabel', () => {
  it('names the days a weekly cadence schedules rather than saying "weekly"', () => {
    expect(cadenceLabel({ type: 'weekly', days: ['mon', 'thu'] })).toBe('Mon, Thu');
  });

  it('reads an interval the way a person would', () => {
    expect(cadenceLabel({ type: 'interval', every: 1, unit: 'day' })).toBe('Every day');
    expect(cadenceLabel({ type: 'interval', every: 1, unit: 'week' })).toBe('Every week');
    expect(cadenceLabel({ type: 'interval', every: 3, unit: 'day' })).toBe('Every 3 days');
    expect(cadenceLabel({ type: 'interval', every: 2, unit: 'week' })).toBe('Every 2 weeks');
  });

  it('calls a daily cadence daily', () => {
    expect(cadenceLabel({ type: 'daily' })).toBe('Daily');
  });
});

describe('complianceWindow', () => {
  it('is 28 days ending on the Day under test', () => {
    expect(complianceWindow(TODAY)).toEqual({ from: '2026-09-01', to: '2026-09-28' });
  });

  it('is the selected length ending on the Day under test', () => {
    expect(windowOf(7, TODAY)).toEqual({ from: '2026-09-22', to: '2026-09-28' });
    expect(windowOf(90, TODAY)).toEqual({ from: '2026-07-01', to: '2026-09-28' });
  });
});

describe('habitIsDue', () => {
  it('schedules from the creation day forward', () => {
    const createdToday = plan({}, '2026-09-28T09:00:00.000Z');
    expect(habitIsDue(createdToday, TODAY, 0)).toBe(true);
    expect(habitIsDue(createdToday, '2026-09-27' as DateString, 0)).toBe(false);
  });

  it('follows the cadence, not the calendar', () => {
    const mondays = plan({ cadence: { type: 'weekly', days: ['mon'] } });
    expect(habitIsDue(mondays, TODAY, 0)).toBe(true);
    expect(habitIsDue(mondays, '2026-09-29' as DateString, 0)).toBe(false);
  });

  it('leaves an archived habit out of Today', () => {
    expect(habitIsDue(plan({ state: 'archived' }), TODAY, 0)).toBe(false);
  });
});

describe('cellsLabel', () => {
  it('summarises a strip in one sentence', () => {
    const cells = [
      { day: '2026-09-27' as DateString, state: 'done_full' as const },
      { day: '2026-09-28' as DateString, state: 'skipped' as const },
    ];
    expect(cellsLabel(cells, windowOf(7, TODAY))).toBe(
      '2026-09-22 to 2026-09-28: 2 scheduled days, 1 done, 1 skipped, 0 missed.',
    );
  });
});
