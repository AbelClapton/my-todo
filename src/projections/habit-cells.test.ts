import { describe, expect, it } from 'vitest';

import type { Habit } from '@/domain/atoms/habit';
import type { DateString } from '@/domain/ids';
import { INBOX_AREA_ID } from '@/domain/layers/area';
import type { HabitPlan } from '@/projections/habit-fold';

import { complianceCells, countCells } from './habit-cells';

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

const WINDOW = { from: '2026-09-22' as DateString, to: '2026-09-28' as DateString };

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
    expect(complianceCells(withEntries, WINDOW, 0)).toEqual([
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
});

describe('countCells', () => {
  it('counts skips and partials apart from misses', () => {
    const cells = [
      { day: '2026-09-01' as DateString, state: 'done_full' as const },
      { day: '2026-09-02' as DateString, state: 'done_minimum' as const },
      { day: '2026-09-03' as DateString, state: 'skipped' as const },
      { day: '2026-09-04' as DateString, state: 'missed' as const },
      { day: '2026-09-05' as DateString, state: 'partial' as const },
    ];
    expect(countCells(cells)).toEqual({ done: 2, skipped: 1, missed: 1, partial: 1 });
  });
});
