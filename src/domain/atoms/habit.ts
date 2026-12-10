import type { Cadence, HabitCheckVersion, HabitTarget } from '../events/habit';
import type { DateString } from '../ids';

/**
 * The Habit atom (`02-architecture/object-model.md`): anything with a
 * recurrence and a compliance state.
 */

/**
 * Six compliance states, of which **five are logged**. `'missed'` is derived —
 * a scheduled day with no entry — and is never a log entry. `'partial'` is the
 * state of a counted habit (ADR 0040) whose day has some, but not all, reps.
 */
export type ComplianceState =
  'done_full' | 'done_minimum' | 'done_repair' | 'partial' | 'skipped' | 'missed';

export type ComplianceEntry = {
  readonly day: DateString;
  readonly state: ComplianceState;
  /** A counted habit's reps on this day; absent for a binary check. */
  readonly count?: number;
};

/** The logged half: what a check or a skip produced. */
export type LoggedComplianceState = Exclude<ComplianceState, 'missed'>;

export const complianceStateForCheck = (version: HabitCheckVersion): LoggedComplianceState =>
  version === 'full' ? 'done_full' : version === 'minimum' ? 'done_minimum' : 'done_repair';

export type Habit = {
  readonly id: string;
  readonly name: string;
  readonly cadence: Cadence;
  /** A display string for the floor, not a number of minutes. */
  readonly minimum_viable?: string;
  /** Reps that make one scheduled day complete (ADR 0040). */
  readonly target?: HabitTarget;
  readonly area_id: string;
  /** Set when the habit is part of a protocol. */
  readonly protocol_id?: string;
  readonly state: 'active' | 'archived';
  /** Derived from the log, never stored. */
  readonly compliance: readonly ComplianceEntry[];
};
