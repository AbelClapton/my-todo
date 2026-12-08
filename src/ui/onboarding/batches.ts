import { ulid } from 'ulid';

import { DEFAULT_DAY_BOUNDARY_HOUR, dayAt } from '@/domain/day';
import type { LogEntry } from '@/domain/events';
import type { DateString } from '@/domain/ids';
import { BUILT_IN_AREA_IDS, SEEDED_AREAS } from '@/domain/layers/area';
import type { PendingEntry } from '@/domain/log/append';

/**
 * The entries onboarding writes (`06-flows/onboarding.md`).
 *
 * The flow is a set of batches rather than a screen's private state, for the same
 * reason the rituals are (`ui/modes/calendar/rituals.ts`): what onboarding writes is
 * a decision the flow doc makes, and it is testable without a click.
 *
 * **Every batch is idempotent against the log.** Going back a screen and forward
 * again must not seed a second Inbox or a second "Walk", so the existing ids and
 * names travel in and are filtered out.
 */

export type HabitPreset = {
  readonly name: string;
  readonly minimum: string;
};

/** The eight the doc lists, in the doc's order (`06-flows/onboarding.md` §Screen 3). */
export const HABIT_PRESETS: readonly HabitPreset[] = [
  { name: 'Meditate', minimum: '1 minute' },
  { name: 'Walk', minimum: 'to the mailbox' },
  { name: 'Read', minimum: '1 page' },
  { name: 'Drink water', minimum: '1 glass' },
  { name: 'Stretch', minimum: '1 minute' },
  { name: 'Journal', minimum: '1 sentence' },
  { name: 'Sleep by 11pm', minimum: 'within 30 min' },
  { name: 'Wake at a consistent time', minimum: 'within 30 min' },
];

export type CustomArea = { readonly id: string; readonly name: string };

export type OnboardingContext = {
  readonly existingAreaIds: ReadonlySet<string>;
  readonly existingHabitNames: ReadonlySet<string>;
};

/** What the log already holds, so a re-entered screen does not write twice. */
export function onboardingContext(entries: readonly LogEntry[]): OnboardingContext {
  const existingAreaIds = new Set<string>();
  const existingHabitNames = new Set<string>();
  for (const entry of entries) {
    if (entry.type === 'area.created') {
      existingAreaIds.add(entry.payload.area_id);
    }
    if (entry.type === 'habit.created') {
      existingHabitNames.add(entry.payload.name);
    }
  }
  return { existingAreaIds, existingHabitNames };
}

/**
 * Inbox first, then the seeded Areas in the doc's order, then the user's own.
 * **Inbox is not one of the four** — it is created on this screen and cannot be
 * deselected, which is why it is not a chip the user toggles.
 */
export function areasToSeed(
  selectedSeedIds: readonly string[],
  custom: readonly CustomArea[],
): readonly { readonly id: string; readonly name: string }[] {
  return [
    { id: BUILT_IN_AREA_IDS.inbox, name: 'Inbox' },
    ...SEEDED_AREAS.filter((area) => selectedSeedIds.includes(area.id)),
    ...custom,
  ];
}

export function areasBatch(input: {
  readonly selectedSeedIds: readonly string[];
  readonly custom: readonly CustomArea[];
  readonly existingAreaIds: ReadonlySet<string>;
}): PendingEntry[] {
  return areasToSeed(input.selectedSeedIds, input.custom)
    .filter((area) => !input.existingAreaIds.has(area.id))
    .map((area) => ({
      type: 'area.created',
      actor: { type: 'user' } as const,
      payload: { area_id: area.id, name: area.name },
    }));
}

/** The habit's Area: the first kept one in the doc's order, or Inbox when none were kept. */
export function habitArea(selectedSeedIds: readonly string[]): string {
  return (
    SEEDED_AREAS.find((area) => selectedSeedIds.includes(area.id))?.id ?? BUILT_IN_AREA_IDS.inbox
  );
}

export function habitEntry(preset: HabitPreset, areaId: string): PendingEntry {
  return {
    type: 'habit.created',
    actor: { type: 'user' },
    payload: {
      habit_id: ulid(),
      name: preset.name,
      cadence: { type: 'daily' },
      minimum_viable: preset.minimum,
      area_id: areaId,
    },
  };
}

/** Screen 4's fallback: the literal text, Inbox, and no dates (§Note on build order). */
export function firstTaskEntry(title: string): PendingEntry {
  return {
    type: 'task.created',
    actor: { type: 'user' },
    payload: {
      task_id: ulid(),
      title: title.trim(),
      area_id: BUILT_IN_AREA_IDS.inbox,
      source: 'user',
    },
  };
}

/**
 * Screen 7's suppression: *"The morning plan is suppressed for the rest of today —
 * the setup flow was the day's ritual."* It is the ordinary skip entry rather than a
 * new type, which is why the Day view needs no onboarding-specific rule.
 */
export function planSkippedEntry(day: DateString): PendingEntry {
  return {
    type: 'day.plan_skipped',
    actor: { type: 'user' },
    payload: { day, kind: 'morning' },
  };
}

/** The Day onboarding lands on, at the shipping boundary (ADR 0027). */
export function landingDay(now: Date): DateString {
  return dayAt(now.toISOString(), -now.getTimezoneOffset(), DEFAULT_DAY_BOUNDARY_HOUR);
}
