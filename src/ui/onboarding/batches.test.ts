import { describe, expect, it } from 'vitest';

import { BUILT_IN_AREA_IDS, SEEDED_AREAS } from '@/domain/layers/area';

import {
  HABIT_PRESETS,
  areasBatch,
  areasToSeed,
  habitArea,
  habitEntry,
  onboardingContext,
  planSkippedEntry,
} from './batches';

describe('the onboarding presets', () => {
  it('lists the eight habits in the doc’s order, each with a minimum', () => {
    expect(HABIT_PRESETS.map((preset) => preset.name)).toEqual([
      'Meditate',
      'Walk',
      'Read',
      'Drink water',
      'Stretch',
      'Journal',
      'Sleep by 11pm',
      'Wake at a consistent time',
    ]);
    for (const preset of HABIT_PRESETS) {
      expect(preset.minimum).not.toBe('');
    }
  });
});

describe('seeding Areas', () => {
  it('puts Inbox first, then the Areas the user kept, then their own', () => {
    const custom = [{ id: '01J0AREACUSTOM0000000000001', name: 'Garden' }];
    expect(areasToSeed([BUILT_IN_AREA_IDS.work], custom)).toEqual([
      { id: BUILT_IN_AREA_IDS.inbox, name: 'Inbox' },
      { id: BUILT_IN_AREA_IDS.work, name: 'Work' },
      ...custom,
    ]);
  });

  it('seeds Inbox even when the user deselected all four', () => {
    expect(areasToSeed([], [])).toEqual([{ id: BUILT_IN_AREA_IDS.inbox, name: 'Inbox' }]);
  });

  it('does not write an Area the log already created', () => {
    const batch = areasBatch({
      selectedSeedIds: SEEDED_AREAS.map((area) => area.id),
      custom: [],
      existingAreaIds: new Set([BUILT_IN_AREA_IDS.inbox, BUILT_IN_AREA_IDS.health]),
    });

    expect(batch.map((entry) => entry.payload)).toEqual([
      { area_id: BUILT_IN_AREA_IDS.work, name: 'Work' },
      { area_id: BUILT_IN_AREA_IDS.home, name: 'Home' },
      { area_id: BUILT_IN_AREA_IDS.learning, name: 'Learning' },
    ]);
  });

  it('files the first habit under the first Area kept, and Inbox when none were', () => {
    // "First" is the doc's order, not the order the chips were tapped, so the
    // same selection files the same way twice.
    expect(habitArea([BUILT_IN_AREA_IDS.learning, BUILT_IN_AREA_IDS.work])).toBe(
      BUILT_IN_AREA_IDS.work,
    );
    expect(habitArea([])).toBe(BUILT_IN_AREA_IDS.inbox);
  });
});

describe('the entries the flow writes', () => {
  it('creates the habit daily, with its minimum, in the chosen Area', () => {
    const entry = habitEntry(HABIT_PRESETS[1]!, BUILT_IN_AREA_IDS.health);
    expect(entry.type).toBe('habit.created');
    expect(entry.payload).toMatchObject({
      name: 'Walk',
      cadence: { type: 'daily' },
      minimum_viable: 'to the mailbox',
      area_id: BUILT_IN_AREA_IDS.health,
    });
  });

  it('suppresses the morning plan with the ordinary skip entry', () => {
    const entry = planSkippedEntry('2026-09-28');
    expect(entry).toMatchObject({
      type: 'day.plan_skipped',
      payload: { day: '2026-09-28', kind: 'morning' },
    });
  });

  it('reads which Areas and habits the log already holds', () => {
    const context = onboardingContext([
      {
        id: '01J0ENTRY000000000000000001',
        type: 'area.created',
        actor: { type: 'user' },
        payload: { area_id: BUILT_IN_AREA_IDS.inbox, name: 'Inbox' },
        timestamp: '2026-09-28T09:00:00.000Z',
        schema_version: 1,
        device_id: '01J0DEVICE0000000000000001',
        seq: 1,
        sync: true,
      },
      {
        id: '01J0ENTRY000000000000000002',
        type: 'habit.created',
        actor: { type: 'user' },
        payload: {
          habit_id: '01J0HABIT00000000000000001',
          name: 'Walk',
          cadence: { type: 'daily' },
          area_id: BUILT_IN_AREA_IDS.inbox,
        },
        timestamp: '2026-09-28T09:00:01.000Z',
        schema_version: 1,
        device_id: '01J0DEVICE0000000000000001',
        seq: 2,
        sync: true,
      },
    ]);

    expect([...context.existingAreaIds]).toEqual([BUILT_IN_AREA_IDS.inbox]);
    expect([...context.existingHabitNames]).toEqual(['Walk']);
  });
});
