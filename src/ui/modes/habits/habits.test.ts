import { describe, expect, it } from 'vitest';

import type { Habit } from '@/domain/atoms/habit';
import type { DateString } from '@/domain/ids';
import { INBOX_AREA_ID } from '@/domain/layers/area';
import type { HabitPlan } from '@/projections/habit-fold';

import { cadenceLabel, complianceCells, complianceWindow, countCells, habitIsDue, windowOf } from './habits';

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

describe('complianceCells', () => {
  it('draws one cell per scheduled day, and derives the days with no entry', () => {
    const withEntries = plan(
      {
        compliance: [
          { day: '2026-09-27' as DateString, state: 'done_full' },
          { day: '2026-09-28' as DateString, state: 'skipped' },
        ],
      },
      '2026-09-26T09:00:00.000Z',
    );

    // Created on the 26th, so a 7-day window has three days, not seven.
    expect(complianceCells(withEntries, windowOf(7, TODAY), 0)).toEqual([
      { day: '2026-09-26', state: 'missed' },
      { day: '2026-09-27', state: 'done_full' },
      { day: '2026-09-28', state: 'skipped' },
    ]);
  });

  it('leaves out the days the cadence does not schedule', () => {
    const mondays = plan(
      { cadence: { type: 'weekly', days: ['mon'] } },
      '2026-08-31T09:00:00.000Z',
    );

    const cells = complianceCells(mondays, { from: '2026-09-01', to: '2026-09-28' }, 0);
    expect(cells.map((cell) => cell.day)).toEqual([
      '2026-09-07',
      '2026-09-14',
      '2026-09-21',
      '2026-09-28',
    ]);
    expect(cells.every((cell) => cell.state === 'missed')).toBe(true);
  });

  it('counts what the strip draws, including skips apart from misses', () => {
    const cells = [
      { day: '2026-09-01' as DateString, state: 'done_full' as const },
      { day: '2026-09-02' as DateString, state: 'done_minimum' as const },
      { day: '2026-09-03' as DateString, state: 'skipped' as const },
      { day: '2026-09-04' as DateString, state: 'missed' as const },
    ];
    expect(countCells(cells)).toEqual({ done: 2, skipped: 1, missed: 1 });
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
