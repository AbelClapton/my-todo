import { Link } from '@tanstack/react-router';
import { Check } from 'lucide-react';
import { useCallback, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';

import type { DateString } from '@/domain/ids';

import { FOCUS_RING } from '@/ui/components/focus-ring';
import { CaptureField, useCaptureReveal } from '@/ui/components/capture-field';
import { DRAG_SLOP_PX } from '@/ui/components/swipe';
import { SwipeSurface } from '@/ui/components/swipe-surface';
import { TOAST_HOLDS, Toast } from '@/ui/components/toast';
import { useCaptureNote } from '@/ui/data/use-capture-note';
import { useLog } from '@/ui/data/use-log';
import { haptic } from '@/ui/haptics';
import { iconSize } from '@/ui/tokens';

import { cadenceLabel } from './habits';
import { ComplianceStrip } from './compliance-strip';
import { useHabits, type HabitGroup, type HabitRow, type HistoryRow } from './use-habits';

/**
 * Habits mode (`05-modules/habits.md` §Scopes).
 *
 * - **Today** — habits the cadence schedules today, with the checkbox and the
 *   doc's three affordances, **one per state** (ADR 0038): **tap = full**,
 *   **long-press the checkbox = minimum**, **swipe left = skip**. A check at
 *   either version is reversed by tapping the checkbox, and a skip by the same
 *   tap, so no toast is involved (ADR 0010). The row's long-press — anywhere but
 *   the checkbox — belongs to the AI menu, which arrives with Tier 2.
 * - **All** — every active habit, grouped by Area, and **no checkbox**: a check
 *   there would land on a day the cadence did not schedule, and the denominator
 *   is the scheduled days, so an off-day check would read above 100%.
 * - **History** — every active habit over a window, with its compliance strip.
 *   The strip draws one cell per *scheduled* day, which is what keeps a weekly
 *   habit's chart from reading as three weeks of failure.
 *
 * The scope is **search state**, because the mode's own control is a scope
 * selector (`03-experience/app-shell.md` §The header) and a scope is the kind of
 * thing a browser's back button should undo. The history window is component
 * state: it is a reading distance, not a destination.
 */

export type HabitsScope = 'today' | 'all' | 'history';

/** §Long-press feel: 400ms before a hold commits. */
const HOLD_MS = 400;

type WindowLength = 7 | 30 | 90;

export function HabitsMode({
  scope,
  onScopeChange,
}: {
  readonly scope: HabitsScope;
  readonly onScopeChange: (scope: HabitsScope) => void;
}) {
  const { append } = useLog();

  const [windowLength, setWindowLength] = useState<WindowLength>(30);
  const [customOn, setCustomOn] = useState(false);
  const [customFrom, setCustomFrom] = useState<DateString | ''>('');
  const [customTo, setCustomTo] = useState<DateString | ''>('');

  const historySpec = useMemo(
    () =>
      customOn && customFrom !== '' && customTo !== ''
        ? { from: customFrom, to: customTo }
        : { days: windowLength },
    [customFrom, customOn, customTo, windowLength],
  );

  const { today, todayRows, groups, historyRows, window, canWrite } = useHabits(historySpec);
  const capture = useCaptureReveal();
  const noteCapture = useCaptureNote();

  const check = (row: HabitRow, version: 'full' | 'minimum'): void => {
    haptic('completion');
    void append({
      type: 'habit.checked',
      actor: { type: 'user' },
      payload: { habit_id: row.plan.habit.id, day: today, version },
    });
  };

  const uncheck = (row: HabitRow): void => {
    void append({
      type: 'habit.unchecked',
      actor: { type: 'user' },
      payload: { habit_id: row.plan.habit.id, day: today },
    });
  };

  const skip = (row: HabitRow): void => {
    void append({
      type: 'habit.skipped',
      actor: { type: 'user' },
      payload: { habit_id: row.plan.habit.id, day: today },
    });
  };

  /**
   * The checkbox's own meaning, shared by a tap and a right swipe: an empty or
   * skipped day is checked full; a checked day is unchecked. The skip case is
   * ADR 0038's reversal — `habit.checked`, not an uncheck that leaves no record
   * of the day.
   */
  const tap = (row: HabitRow): void => {
    if (row.outcome === null || row.outcome === 'skipped') {
      check(row, 'full');
    } else {
      uncheck(row);
    }
  };

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col gap-space-7 px-space-5 py-space-8">
      <header className="flex flex-col gap-space-3">
        <div className="flex items-center justify-between gap-space-3">
          <h1 className="text-type-title-1 text-text-primary">Habits</h1>
          <Link
            to="/habits/new"
            aria-label="New habit"
            className={`flex min-h-touch-min items-center justify-center rounded-md border border-border-default px-space-4 text-type-subhead text-text-primary ${FOCUS_RING}`}
          >
            +
          </Link>
        </div>

        <div role="group" aria-label="Scope" className="flex gap-space-1">
          {(
            [
              { key: 'today', label: 'Today' },
              { key: 'all', label: 'All' },
              { key: 'history', label: 'History' },
            ] as const
          ).map((option) => (
            <button
              key={option.key}
              type="button"
              aria-pressed={scope === option.key}
              onClick={() => onScopeChange(option.key)}
              className={`min-h-control-md flex-1 rounded-md border px-space-3 text-type-subhead ${FOCUS_RING} ${
                scope === option.key
                  ? 'border-accent-default bg-accent-subtle text-accent-text'
                  : 'border-border-default text-text-secondary'
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </header>

      {capture.open ? (
        <CaptureField
          label="Capture a note"
          disabled={!noteCapture.canWrite}
          onSubmit={(text) => {
            void noteCapture.capture(text);
          }}
          onDismiss={capture.dismiss}
          focusKey={capture.focusKey}
        />
      ) : null}

      <div className="flex flex-col gap-space-7" {...capture.pullProps}>
        {scope === 'today' ? (
          <TodayScope
            rows={todayRows}
            canWrite={canWrite}
            onTap={tap}
            onMinimum={(row) => check(row, 'minimum')}
            onSkip={skip}
          />
        ) : null}

        {scope === 'all' ? <AllScope groups={groups} /> : null}

        {scope === 'history' ? (
          <HistoryScope
            rows={historyRows}
            windowLength={windowLength}
            customOn={customOn}
            customFrom={customFrom}
            customTo={customTo}
            onWindowLength={(days) => {
              setCustomOn(false);
              setWindowLength(days);
            }}
            onCustom={() => {
              setCustomFrom(window.from);
              setCustomTo(window.to);
              setCustomOn(true);
            }}
            onFrom={setCustomFrom}
            onTo={setCustomTo}
          />
        ) : null}
      </div>

      {noteCapture.captured ? (
        <Toast
          message="Captured to Inbox"
          holdMs={TOAST_HOLDS.confirm}
          onDismiss={noteCapture.dismissCaptured}
        />
      ) : null}
    </main>
  );
}

function TodayScope({
  rows,
  canWrite,
  onTap,
  onMinimum,
  onSkip,
}: {
  readonly rows: readonly HabitRow[];
  readonly canWrite: boolean;
  readonly onTap: (row: HabitRow) => void;
  readonly onMinimum: (row: HabitRow) => void;
  readonly onSkip: (row: HabitRow) => void;
}) {
  if (rows.length === 0) {
    return (
      <EmptyState
        headline="Nothing due today."
        detail="Habits appear here on the days their cadence falls on."
      />
    );
  }

  return (
    <ul className="flex flex-col">
      {rows.map((row) => (
        <TodayRow
          key={row.plan.habit.id}
          row={row}
          canWrite={canWrite}
          onTap={() => onTap(row)}
          onMinimum={() => onMinimum(row)}
          onSkip={() => onSkip(row)}
        />
      ))}
    </ul>
  );
}

function AllScope({ groups }: { readonly groups: readonly HabitGroup[] }) {
  if (groups.length === 0) {
    return (
      <EmptyState
        headline="Nothing tracked."
        detail="Every habit gets a version you can do on a bad day."
      />
    );
  }

  return (
    <div className="flex flex-col gap-space-7">
      {groups.map((group) => (
        <section key={group.areaId} aria-label={group.areaName} className="flex flex-col gap-space-2">
          <h2 className="text-type-title-3 text-text-primary">{group.areaName}</h2>
          <ul className="flex flex-col">
            {group.rows.map((row) => (
              <AllRow key={row.plan.habit.id} row={row} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function HistoryScope({
  rows,
  windowLength,
  customOn,
  customFrom,
  customTo,
  onWindowLength,
  onCustom,
  onFrom,
  onTo,
}: {
  readonly rows: readonly HistoryRow[];
  readonly windowLength: WindowLength;
  readonly customOn: boolean;
  readonly customFrom: DateString | '';
  readonly customTo: DateString | '';
  readonly onWindowLength: (days: WindowLength) => void;
  readonly onCustom: () => void;
  readonly onFrom: (day: DateString | '') => void;
  readonly onTo: (day: DateString | '') => void;
}) {
  if (rows.length === 0) {
    return <EmptyState headline="Nothing to show." detail="This fills in as you check the habit off." />;
  }

  return (
    <div className="flex flex-col gap-space-4">
      <div role="group" aria-label="Window" className="flex gap-space-1">
        {([7, 30, 90] as const).map((days) => (
          <button
            key={days}
            type="button"
            aria-pressed={!customOn && windowLength === days}
            onClick={() => onWindowLength(days)}
            className={`min-h-control-md flex-1 rounded-md border px-space-2 text-type-subhead ${FOCUS_RING} ${
              !customOn && windowLength === days
                ? 'border-accent-default bg-accent-subtle text-accent-text'
                : 'border-border-default text-text-secondary'
            }`}
          >
            {days} days
          </button>
        ))}
        <button
          type="button"
          aria-pressed={customOn}
          onClick={onCustom}
          className={`min-h-control-md flex-1 rounded-md border px-space-2 text-type-subhead ${FOCUS_RING} ${
            customOn
              ? 'border-accent-default bg-accent-subtle text-accent-text'
              : 'border-border-default text-text-secondary'
          }`}
        >
          Custom
        </button>
      </div>

      {customOn ? (
        <div className="flex gap-space-3">
          <input
            type="date"
            aria-label="From"
            value={customFrom}
            max={customTo === '' ? undefined : customTo}
            onChange={(event) => onFrom(event.target.value as DateString | '')}
            className={`h-control-lg flex-1 rounded-md border border-border-default bg-bg-sunken px-space-4 text-type-body text-text-primary ${FOCUS_RING}`}
          />
          <input
            type="date"
            aria-label="To"
            value={customTo}
            min={customFrom === '' ? undefined : customFrom}
            onChange={(event) => onTo(event.target.value as DateString | '')}
            className={`h-control-lg flex-1 rounded-md border border-border-default bg-bg-sunken px-space-4 text-type-body text-text-primary ${FOCUS_RING}`}
          />
        </div>
      ) : null}

      <ul className="flex flex-col">
        {rows.map((row) => (
          <HistoryRowItem key={row.plan.habit.id} row={row} />
        ))}
      </ul>
    </div>
  );
}

function EmptyState({ headline, detail }: { readonly headline: string; readonly detail: string }) {
  return (
    <section className="flex flex-col items-start gap-space-2">
      <h2 className="text-type-title-3 text-text-primary">{headline}</h2>
      <p className="text-type-body text-text-secondary">{detail}</p>
      <Link
        to="/habits/new"
        className={`rounded-md text-type-subhead text-accent-text ${FOCUS_RING}`}
      >
        Add a habit
      </Link>
    </section>
  );
}

function HistoryRowItem({ row }: { readonly row: HistoryRow }) {
  const { habit } = row.plan;
  const completed = row.compliance.full + row.compliance.minimum + row.compliance.repair;

  return (
    <li className="flex flex-col gap-space-2 py-space-3">
      <div className="flex items-baseline gap-space-3">
        <Link
          to="/habits/$habitId"
          params={{ habitId: habit.id }}
          className="min-w-0 flex-1 text-type-body text-text-primary"
        >
          {habit.name}
        </Link>
        <span className="shrink-0 text-type-footnote tabular-nums text-text-secondary">
          {completed}/{row.compliance.scheduled}
        </span>
      </div>
      <span className="text-type-footnote text-text-secondary">
        {cadenceLabel(habit.cadence)} · {row.areaName}
      </span>
      <ComplianceStrip cells={row.cells} label={row.label} />
    </li>
  );
}

/** Name, cadence · area · minimum, and the count — the row without an action. */
function AllRow({ row }: { readonly row: HabitRow }) {
  const { habit } = row.plan;
  const completed = row.compliance.full + row.compliance.minimum + row.compliance.repair;

  return (
    <li className="flex min-h-row-default items-center gap-space-3">
      <div className="flex min-w-0 flex-1 flex-col">
        <Link
          to="/habits/$habitId"
          params={{ habitId: habit.id }}
          className="text-type-body text-text-primary"
        >
          {habit.name}
        </Link>
        <span className="text-type-footnote text-text-secondary">
          {cadenceLabel(habit.cadence)} · {row.areaName}
          {habit.minimum_viable === undefined ? null : ` · ${habit.minimum_viable}`}
        </span>
      </div>
      <span className="shrink-0 text-type-footnote tabular-nums text-text-secondary">
        {completed}/{row.compliance.scheduled}
      </span>
    </li>
  );
}

function TodayRow({
  row,
  canWrite,
  onTap,
  onMinimum,
  onSkip,
}: {
  readonly row: HabitRow;
  readonly canWrite: boolean;
  readonly onTap: () => void;
  readonly onMinimum: () => void;
  readonly onSkip: () => void;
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

  /**
   * A hold that turns into a drag is a swipe, not a minimum: the row's swipe
   * starts under the same finger, so the hold yields at the swipe's own slop.
   */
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

  /**
   * The keyboard equivalents are the gesture's (`gesture-vocabulary.md`
   * §Keyboard equivalents): the direction's own key, `E` for check and `D` for
   * skip. `Cmd+Enter` is the keyboard form of the checkbox's hold, so it records
   * minimum rather than opening anything.
   */
  const handleRowKeyDown = (event: KeyboardEvent<HTMLLIElement>): void => {
    if (event.metaKey || event.ctrlKey || event.altKey) {
      return;
    }
    const key = event.key.toLowerCase();
    if (key === 'e') {
      event.preventDefault();
      onTap();
    } else if (key === 'd') {
      event.preventDefault();
      onSkip();
    }
  };

  const done =
    row.outcome === 'done_full' || row.outcome === 'done_minimum' || row.outcome === 'done_repair';
  const isMinimum = row.outcome === 'done_minimum';
  const skipped = row.outcome === 'skipped';
  const completed = row.compliance.full + row.compliance.minimum + row.compliance.repair;

  return (
    <li className="relative" onKeyDown={handleRowKeyDown}>
      <SwipeSurface
        variant="habit"
        onSwipeRight={onTap}
        onSwipeLeft={onSkip}
        disabled={!canWrite}
      >
        <div className="flex min-h-row-default items-center gap-space-3">
          <button
            type="button"
            aria-pressed={done}
            aria-label={
              done ? `Uncheck ${habit.name}${isMinimum ? ' (minimum)' : ''}` : `Check ${habit.name}`
            }
            disabled={!canWrite}
            onPointerDown={startHold}
            onPointerMove={moveHold}
            onPointerUp={cancelHold}
            onPointerLeave={cancelHold}
            onPointerCancel={cancelHold}
            onContextMenu={(event) => {
              // A touch hold also raises the browser's own menu on some
              // platforms; the gesture is ours, not the browser's.
              event.preventDefault();
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
                event.preventDefault();
                onMinimum();
              }
            }}
            onClick={() => {
              // A long press is not a tap: the hold already recorded minimum,
              // and the click that follows the release must not toggle it away.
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
                skipped
                  ? 'border-border-default bg-surface-3'
                  : done
                    ? 'border-accent-default bg-accent-default text-on-fill'
                    : 'border-border-strong bg-surface-1',
                isMinimum ? 'border-b-2 border-b-success-default' : '',
              ].join(' ')}
            >
              {done ? <Check size={iconSize['icon-xs']} /> : null}
              {skipped ? <span className="h-px w-space-3 bg-text-secondary" /> : null}
            </span>
          </button>

          <div className="flex min-w-0 flex-1 flex-col">
            <Link
              to="/habits/$habitId"
              params={{ habitId: habit.id }}
              className="text-type-body text-text-primary"
            >
              {habit.name}
            </Link>
            <span className="text-type-footnote text-text-secondary">
              {cadenceLabel(habit.cadence)} · {row.areaName}
              {habit.minimum_viable === undefined ? null : ` · ${habit.minimum_viable}`}
            </span>
          </div>

          <span className="shrink-0 text-type-footnote tabular-nums text-text-secondary">
            {completed}/{row.compliance.scheduled}
          </span>
        </div>
      </SwipeSurface>
    </li>
  );
}
