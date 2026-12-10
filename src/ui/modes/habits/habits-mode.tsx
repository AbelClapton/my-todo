import { Link } from '@tanstack/react-router';
import { Check, Plus } from 'lucide-react';
import {
  useCallback,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';

import type { DateString } from '@/domain/ids';

import { CaptureField, useCaptureReveal } from '@/ui/components/capture-field';
import { DRAG_SLOP_PX } from '@/ui/components/swipe';
import { SwipeSurface } from '@/ui/components/swipe-surface';
import { EmptyState as EmptyStatePanel } from '@/ui/components/empty-state';
import { ModeHeader } from '@/ui/components/mode-header';
import { Screen } from '@/ui/components/screen';
import { SectionHeader } from '@/ui/components/section-header';
import { ThemeToggle } from '@/ui/components/theme-toggle';
import { Button } from '@/ui/components/ui/button';
import { Input } from '@/ui/components/ui/input';
import { SegmentedControl } from '@/ui/components/ui/segmented-control';
import { TOAST_HOLDS, Toast } from '@/ui/components/toast';
import { useCaptureNote } from '@/ui/data/use-capture-note';
import { useLog } from '@/ui/data/use-log';
import { haptic } from '@/ui/haptics';
import { iconSize } from '@/ui/tokens';

import { formatDay } from '@/ui/format';
import { habitMetaLabel } from './habits';
import { ComplianceStrip } from './compliance-strip';
import { HabitStepper } from './habit-stepper';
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

  /** One rep of a counted habit (ADR 0040). The target's last rep is the win. */
  const addRep = (row: HabitRow): void => {
    const target = row.plan.habit.target;
    if (target === undefined || row.count >= target.count) {
      return;
    }
    haptic(row.count + 1 === target.count ? 'completion' : 'mode-switch');
    void append({
      type: 'habit.rep_logged',
      actor: { type: 'user' },
      payload: { habit_id: row.plan.habit.id, day: today },
    });
  };

  const removeRep = (row: HabitRow): void => {
    if (row.count === 0) {
      return;
    }
    haptic('mode-switch');
    void append({
      type: 'habit.rep_removed',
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
    <Screen width="wide">
      <ModeHeader
        title="Habits"
        subtitle={formatDay(today)}
        trailing={
          <>
            <Button asChild variant="secondary" size="sm">
              <Link to="/habits/new" aria-label="New habit">
                <Plus size={iconSize['icon-sm']} aria-hidden />
              </Link>
            </Button>
            <ThemeToggle />
          </>
        }
        center={
          <SegmentedControl
            aria-label="Scope"
            value={scope}
            onValueChange={onScopeChange}
            options={[
              { value: 'today', label: 'Today' },
              { value: 'all', label: 'All' },
              { value: 'history', label: 'History' },
            ]}
          />
        }
      />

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
            onAddRep={addRep}
            onRemoveRep={removeRep}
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
    </Screen>
  );
}

function TodayScope({
  rows,
  canWrite,
  onTap,
  onMinimum,
  onSkip,
  onAddRep,
  onRemoveRep,
}: {
  readonly rows: readonly HabitRow[];
  readonly canWrite: boolean;
  readonly onTap: (row: HabitRow) => void;
  readonly onMinimum: (row: HabitRow) => void;
  readonly onSkip: (row: HabitRow) => void;
  readonly onAddRep: (row: HabitRow) => void;
  readonly onRemoveRep: (row: HabitRow) => void;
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
    <div className="flex flex-col gap-space-4">
      <SectionHeader
        index="01"
        title="Due today"
        aside={
          <span className="font-mono text-type-caption tabular-nums text-text-secondary">
            {rows.length} due
          </span>
        }
      />
      <ul className="flex flex-col">
        {rows.map((row) => (
          <TodayRow
            key={row.plan.habit.id}
            row={row}
            canWrite={canWrite}
            onTap={() => onTap(row)}
            onMinimum={() => onMinimum(row)}
            onSkip={() => onSkip(row)}
            onAddRep={() => onAddRep(row)}
            onRemoveRep={() => onRemoveRep(row)}
          />
        ))}
      </ul>
    </div>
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
        <section
          key={group.areaId}
          aria-label={group.areaName}
          className="flex flex-col gap-space-2"
        >
          <SectionHeader title={group.areaName} />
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
    return (
      <EmptyState headline="Nothing to show." detail="This fills in as you check the habit off." />
    );
  }

  return (
    <div className="flex flex-col gap-space-4">
      <div role="group" aria-label="Window" className="flex flex-wrap items-center gap-space-2">
        {(
          [
            { value: '7', label: '7 days' },
            { value: '30', label: '30 days' },
            { value: '90', label: '90 days' },
            { value: 'custom', label: 'Custom' },
          ] as const
        ).map((option) => {
          const selected = option.value === 'custom' ? customOn : !customOn && String(windowLength) === option.value;
          return (
            <Button
              key={option.value}
              type="button"
              variant="secondary"
              size="sm"
              aria-pressed={selected}
              onClick={() => {
                if (option.value === 'custom') {
                  onCustom();
                  return;
                }
                onWindowLength(Number(option.value) as WindowLength);
              }}
              className={
                selected
                  ? 'border-accent-default bg-accent-subtle text-accent-text'
                  : undefined
              }
            >
              {option.label}
            </Button>
          );
        })}
      </div>

      {customOn ? (
        <div className="flex gap-space-3">
          <Input
            type="date"
            aria-label="From"
            value={customFrom}
            max={customTo === '' ? undefined : customTo}
            onChange={(event) => onFrom(event.target.value as DateString | '')}
            className="h-control-lg flex-1"
          />
          <Input
            type="date"
            aria-label="To"
            value={customTo}
            min={customFrom === '' ? undefined : customFrom}
            onChange={(event) => onTo(event.target.value as DateString | '')}
            className="h-control-lg flex-1"
          />
        </div>
      ) : null}

      <SectionHeader title="Habits" />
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
    <EmptyStatePanel
      headline={headline}
      detail={detail}
      action={
        <Button asChild variant="primary">
          <Link to="/habits/new">Add a habit</Link>
        </Button>
      }
    />
  );
}

function HistoryRowItem({ row }: { readonly row: HistoryRow }) {
  const { habit } = row.plan;
  const completed = row.compliance.full + row.compliance.minimum + row.compliance.repair;

  return (
    <li className="flex flex-col gap-space-2 border-b border-border-subtle py-space-3 last:border-b-0">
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
        {habitMetaLabel(habit.cadence, row.areaName, habit.target, habit.minimum_viable)}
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
    <li className="flex min-h-row-default items-center gap-space-3 border-b border-border-subtle px-space-2 last:border-b-0 hover:bg-surface-1">
      <div className="flex min-w-0 flex-1 flex-col">
        <Link
          to="/habits/$habitId"
          params={{ habitId: habit.id }}
          className="text-type-body text-text-primary"
        >
          {habit.name}
        </Link>
        <span className="text-type-footnote text-text-secondary">
          {habitMetaLabel(habit.cadence, row.areaName, habit.target, habit.minimum_viable)}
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
  onAddRep,
  onRemoveRep,
}: {
  readonly row: HabitRow;
  readonly canWrite: boolean;
  readonly onTap: () => void;
  readonly onMinimum: () => void;
  readonly onSkip: () => void;
  readonly onAddRep: () => void;
  readonly onRemoveRep: () => void;
}) {
  const { habit } = row.plan;
  const target = habit.target;
  const isCounted = target !== undefined;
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
   * skip. On a counted habit `E` is one more rep, because the checkbox's tap is
   * the stepper's plus (ADR 0040). `Cmd+Enter` is the keyboard form of the
   * checkbox's hold, so it records minimum rather than opening anything.
   */
  const handleRowKeyDown = (event: KeyboardEvent<HTMLLIElement>): void => {
    if (event.metaKey || event.ctrlKey || event.altKey) {
      return;
    }
    const key = event.key.toLowerCase();
    if (key === 'e') {
      event.preventDefault();
      if (target === undefined) {
        onTap();
      } else if (row.count < target.count) {
        onAddRep();
      }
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
    <li
      className="relative border-b border-border-subtle last:border-b-0"
      onKeyDown={handleRowKeyDown}
    >
      <SwipeSurface
        variant="habit"
        onSwipeRight={isCounted ? onAddRep : onTap}
        onSwipeLeft={onSkip}
        disabled={!canWrite}
      >
        <div className="flex min-h-row-default items-center gap-space-3">
          {isCounted ? (
            <HabitStepper
              name={habit.name}
              count={row.count}
              target={target}
              disabled={!canWrite}
              skipped={skipped}
              onAdd={onAddRep}
              onRemove={onRemoveRep}
            />
          ) : (
            <button
              type="button"
              aria-pressed={done}
              aria-label={
                done
                  ? `Uncheck ${habit.name}${isMinimum ? ' (minimum)' : ''}`
                  : `Check ${habit.name}`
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
          )}

          <div className="flex min-w-0 flex-1 flex-col">
            <Link
              to="/habits/$habitId"
              params={{ habitId: habit.id }}
              className="text-type-body text-text-primary"
            >
              {habit.name}
            </Link>
            <span className="text-type-footnote text-text-secondary">
              {habitMetaLabel(habit.cadence, row.areaName, habit.target, habit.minimum_viable)}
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
