import { Check } from 'lucide-react';
import { useCallback, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';

import { FOCUS_RING } from '@/ui/components/focus-ring';
import { DRAG_SLOP_PX } from '@/ui/components/swipe';
import { useNudgeBudget } from '@/ui/data/use-nudge-budget';
import { haptic } from '@/ui/haptics';
import { iconSize } from '@/ui/tokens';

import { useDayWrites } from '../calendar/use-day-writes';
import { HabitStepper } from './habit-stepper';
import { useHabits, type HabitRow } from './use-habits';

/**
 * The daily obligations card (`03-experience/attention-budget.md` §The daily
 * obligations card).
 *
 * *"Once per day ... a single card surfaces with today's habit checkboxes
 * (full/minimum toggles)"* — the protocol metric log is Phase 4, so this is
 * habits only, and it renders nothing at all when no habit is due.
 *
 * Three rules from the doc are the whole behaviour:
 *
 * - **It does not consume nudge budget.** It is not a nudge; it never calls
 *   `block()`.
 * - **It obeys quiet hours, focus and in-event.** A blocked card surfaces on the
 *   next eligible open instead, which falls out of reading the same budget the
 *   rituals do.
 * - **A dismissal is permanent for the day.** The ledger is local storage, where
 *   the nudge firings live, because it is UI state rather than a fact about the
 *   log.
 *
 * The checkbox is ADR 0038's control in its second home — **tap checks full,
 * long-press checks minimum** — and skip is absent because the card has no row
 * to swipe. Whether these homes become one component is a question
 * `05-modules/habits.md` §Surfaces leaves open; this is a second implementation
 * of the same two affordances, not a third shape.
 */

const DISMISSED_KEY = 'small-wins.obligations-dismissed';

/** §Long-press feel: 400ms, the same hold as the habit row. */
const HOLD_MS = 400;

function readDismissed(day: string): boolean {
  try {
    return window.localStorage.getItem(DISMISSED_KEY) === day;
  } catch {
    return false;
  }
}

export function DailyObligationsCard() {
  const { today, todayRows } = useHabits();
  const writes = useDayWrites();
  const [now] = useState(() => new Date().toISOString());
  const budget = useNudgeBudget(now);
  const [dismissed, setDismissed] = useState(() => readDismissed(today));

  if (dismissed || todayRows.length === 0 || budget.blocked !== null) {
    return null;
  }

  const dismiss = () => {
    setDismissed(true);
    try {
      window.localStorage.setItem(DISMISSED_KEY, today);
    } catch {
      // A dismissal that cannot be written still dismisses this render; failing
      // to persist it costs one more card today.
    }
  };

  const check = (row: HabitRow, version: 'full' | 'minimum') => {
    if (!writes.canWrite) {
      return;
    }
    haptic('completion');
    void writes.checkHabit(row.plan.habit.id, today, version);
  };

  const tap = (row: HabitRow) => {
    if (!writes.canWrite) {
      return;
    }
    // ADR 0038's reversal: a checked day is unchecked, and a skipped one — which
    // this card cannot produce, but the Day can — is checked full.
    if (row.outcome === null || row.outcome === 'skipped') {
      check(row, 'full');
    } else {
      void writes.uncheckHabit(row.plan.habit.id, today);
    }
  };

  /** A counted habit's two buttons (ADR 0040); the last rep is the win. */
  const addRep = (row: HabitRow) => {
    const target = row.plan.habit.target;
    if (!writes.canWrite || target === undefined || row.count >= target.count) {
      return;
    }
    haptic(row.count + 1 === target.count ? 'completion' : 'mode-switch');
    void writes.logHabitRep(row.plan.habit.id, today);
  };

  const removeRep = (row: HabitRow) => {
    if (!writes.canWrite || row.count === 0) {
      return;
    }
    haptic('mode-switch');
    void writes.removeHabitRep(row.plan.habit.id, today);
  };

  return (
    <section
      aria-label="Today's obligations"
      className="flex flex-col gap-space-3 rounded-lg border border-border-subtle bg-surface-1 p-space-4"
    >
      <div className="flex items-baseline justify-between gap-space-3">
        <h2 className="text-type-body text-text-primary">
          Today: {todayRows.length} {todayRows.length === 1 ? 'habit' : 'habits'}
        </h2>
        <button
          type="button"
          onClick={dismiss}
          className={`rounded-md text-type-footnote text-text-secondary ${FOCUS_RING}`}
        >
          Dismiss
        </button>
      </div>

      <ul className="flex flex-col">
        {todayRows.map((row) => (
          <li key={row.plan.habit.id} className="flex min-h-row-default items-center gap-space-3">
            {row.plan.habit.target === undefined ? (
              <ObligationCheckbox
                row={row}
                disabled={!writes.canWrite}
                onTap={() => tap(row)}
                onMinimum={() => check(row, 'minimum')}
              />
            ) : (
              <HabitStepper
                name={row.plan.habit.name}
                count={row.count}
                target={row.plan.habit.target}
                disabled={!writes.canWrite}
                skipped={row.outcome === 'skipped'}
                onAdd={() => addRep(row)}
                onRemove={() => removeRep(row)}
              />
            )}
            <span className="min-w-0 flex-1 text-type-body text-text-primary">
              {row.plan.habit.name}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function ObligationCheckbox({
  row,
  disabled,
  onTap,
  onMinimum,
}: {
  readonly row: HabitRow;
  readonly disabled: boolean;
  readonly onTap: () => void;
  readonly onMinimum: () => void;
}) {
  const { habit } = row.plan;
  const [held, setHeld] = useState(false);
  const holdTimer = useRef<number | undefined>(undefined);
  const origin = useRef<{ readonly x: number; readonly y: number } | null>(null);
  const longPressed = useRef(false);

  const cancelHold = useCallback((): void => {
    if (holdTimer.current !== undefined) {
      window.clearTimeout(holdTimer.current);
      holdTimer.current = undefined;
    }
    origin.current = null;
    setHeld(false);
  }, []);

  const startHold = useCallback(
    (event: PointerEvent<HTMLButtonElement>): void => {
      longPressed.current = false;
      origin.current = { x: event.clientX, y: event.clientY };
      setHeld(true);
      holdTimer.current = window.setTimeout(() => {
        holdTimer.current = undefined;
        longPressed.current = true;
        origin.current = null;
        setHeld(false);
        onMinimum();
      }, HOLD_MS);
    },
    [onMinimum],
  );

  const moveHold = useCallback(
    (event: PointerEvent<HTMLButtonElement>): void => {
      const start = origin.current;
      if (start === null) {
        return;
      }
      if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > DRAG_SLOP_PX) {
        cancelHold();
      }
    },
    [cancelHold],
  );

  const done =
    row.outcome === 'done_full' || row.outcome === 'done_minimum' || row.outcome === 'done_repair';
  const isMinimum = row.outcome === 'done_minimum';

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>): void => {
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      onMinimum();
    }
  };

  return (
    <button
      type="button"
      aria-pressed={done}
      aria-label={
        done ? `Uncheck ${habit.name}${isMinimum ? ' (minimum)' : ''}` : `Check ${habit.name}`
      }
      disabled={disabled}
      onPointerDown={startHold}
      onPointerMove={moveHold}
      onPointerUp={cancelHold}
      onPointerLeave={cancelHold}
      onPointerCancel={cancelHold}
      onKeyDown={handleKeyDown}
      onClick={() => {
        if (longPressed.current) {
          longPressed.current = false;
          return;
        }
        onTap();
      }}
      className="flex min-h-touch-min min-w-touch-min shrink-0 items-center justify-center"
    >
      <span
        aria-hidden
        style={held ? { transform: 'scale(0.97)' } : undefined}
        className={[
          'flex h-control-xs w-control-xs items-center justify-center rounded-sm border transition-transform duration-duration-instant',
          done
            ? 'border-accent-default bg-accent-default text-on-fill'
            : 'border-border-strong bg-surface-1',
          isMinimum ? 'border-b-2 border-b-success-default' : '',
        ].join(' ')}
      >
        {done ? <Check size={iconSize['icon-xs']} /> : null}
      </span>
    </button>
  );
}
