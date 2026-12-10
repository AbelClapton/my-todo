import { Minus, Plus } from 'lucide-react';

import type { HabitTarget } from '@/domain/events/habit';

import { FOCUS_RING } from '@/ui/components/focus-ring';
import { iconSize } from '@/ui/tokens';

import { progressLabel } from './habits';

/**
 * A counted habit's control (ADR 0040): `[−] 3/8 [+]`, one rep per tap.
 *
 * The stepper replaces the checkbox in all three homes a habit is checked in
 * (the Habits Today scope, the daily obligations card, the Calendar's Day view),
 * because "check" no longer names the act — a day is complete when the target is
 * met. The two buttons are real controls with 44px targets, so the keyboard and
 * a screen reader reach each rep without a gesture.
 *
 * The progress text is `aria-live="polite"`: a tap changes the number and the
 * announcement is the only feedback a screen-reader user gets, since the count
 * itself is the state. `+` stops at the target and `−` stops at zero, so a
 * mis-tap is corrected by the neighbouring button rather than by a toast.
 */
export function HabitStepper({
  name,
  count,
  target,
  disabled,
  skipped,
  onAdd,
  onRemove,
}: {
  readonly name: string;
  readonly count: number;
  readonly target: HabitTarget;
  readonly disabled: boolean;
  readonly skipped: boolean;
  readonly onAdd: () => void;
  readonly onRemove: () => void;
}) {
  const complete = count >= target.count;
  const progress = progressLabel(count, target);

  return (
    <span className="flex shrink-0 items-center gap-space-1">
      <button
        type="button"
        aria-label={`Remove one ${name}, ${count} of ${target.count}`}
        disabled={disabled || count === 0}
        onClick={onRemove}
        className={`flex min-h-touch-min min-w-touch-min items-center justify-center rounded-sm border border-border-default bg-surface-1 text-text-secondary disabled:opacity-40 ${FOCUS_RING}`}
      >
        <Minus size={iconSize['icon-xs']} />
      </button>

      <span
        aria-live="polite"
        aria-atomic="true"
        className={`flex w-space-9 items-center justify-center gap-space-1 text-type-footnote tabular-nums ${
          complete ? 'text-success-text' : 'text-text-secondary'
        }`}
      >
        <span className="sr-only">{skipped ? `${name} skipped, ` : `${name}, `}</span>
        {skipped ? <span aria-hidden className="h-px w-space-2 bg-text-secondary" /> : null}
        <span>{progress}</span>
      </span>

      <button
        type="button"
        aria-label={`Add one ${name}, ${count} of ${target.count}`}
        disabled={disabled || complete}
        onClick={onAdd}
        className={`flex min-h-touch-min min-w-touch-min items-center justify-center rounded-sm border border-border-default bg-surface-1 text-text-primary disabled:opacity-40 ${FOCUS_RING}`}
      >
        <Plus size={iconSize['icon-xs']} />
      </button>
    </span>
  );
}
