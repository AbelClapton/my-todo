import { Link } from '@tanstack/react-router';
import { Check } from 'lucide-react';
import { useCallback, useRef, useState } from 'react';

import { FOCUS_RING } from '@/ui/components/focus-ring';
import { Sheet } from '@/ui/components/sheet';
import { useLog } from '@/ui/data/use-log';
import { haptic } from '@/ui/haptics';
import { iconSize } from '@/ui/tokens';

import { cadenceLabel } from './habits';
import { useHabits, type HabitGroup, type HabitRow } from './use-habits';

/**
 * Habits mode (`05-modules/habits.md` §Scopes).
 *
 * **Two scopes, and the third arrives with its own pass.** Today is the scope with
 * an action on it — **full · minimum · skip** — and it is the one the doc gives
 * checkboxes. All is a browsing list grouped by Area, and it draws **no
 * checkbox**: a check there would land on a day the cadence did not schedule, and
 * the denominator is the scheduled days, so an off-day check would read above
 * 100%. History comes next.
 *
 * The scope is **search state**, not component state, because the mode's own
 * control is a scope selector (`03-experience/app-shell.md` §The header) and a
 * scope is the kind of thing a browser's back button should undo.
 *
 * The Today row's gestures are the doc's: tap checks full; a 400ms hold opens the
 * mini-menu; `Cmd+Enter` is the keyboard form of the hold; a hold is not a tap.
 */

export type HabitsScope = 'today' | 'all';

/** §Long-press feel: 400ms before the menu appears. */
const HOLD_MS = 400;

type MenuChoice = 'full' | 'minimum' | 'skip';

export function HabitsMode({
  scope,
  onScopeChange,
}: {
  readonly scope: HabitsScope;
  readonly onScopeChange: (scope: HabitsScope) => void;
}) {
  const { append } = useLog();
  const { today, todayRows, groups, canWrite } = useHabits();
  const [menuHabitId, setMenuHabitId] = useState<string | null>(null);

  const menuRow = todayRows.find((row) => row.plan.habit.id === menuHabitId) ?? null;

  const check = (row: HabitRow): void => {
    haptic('completion');
    void append({
      type: 'habit.checked',
      actor: { type: 'user' },
      payload: { habit_id: row.plan.habit.id, day: today, version: 'full' },
    });
  };

  const uncheck = (row: HabitRow): void => {
    void append({
      type: 'habit.unchecked',
      actor: { type: 'user' },
      payload: { habit_id: row.plan.habit.id, day: today },
    });
  };

  const choose = (choice: MenuChoice): void => {
    if (menuRow === null) {
      return;
    }
    const habitId = menuRow.plan.habit.id;
    if (choice === 'skip') {
      void append({
        type: 'habit.skipped',
        actor: { type: 'user' },
        payload: { habit_id: habitId, day: today },
      });
    } else {
      haptic('completion');
      void append({
        type: 'habit.checked',
        actor: { type: 'user' },
        payload: { habit_id: habitId, day: today, version: choice },
      });
    }
    setMenuHabitId(null);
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

      {scope === 'today' ? (
        <TodayScope
          rows={todayRows}
          canWrite={canWrite}
          onCheck={check}
          onUncheck={uncheck}
          onOpenMenu={(row) => setMenuHabitId(row.plan.habit.id)}
        />
      ) : (
        <AllScope groups={groups} />
      )}

      <Sheet
        open={menuRow !== null}
        onOpenChange={(open) => {
          if (!open) {
            setMenuHabitId(null);
          }
        }}
        title={menuRow?.plan.habit.name ?? 'Habit'}
        description="How did it go today?"
      >
        <div className="flex flex-col px-space-3 pb-space-4 pt-space-3">
          <MenuButton onClick={() => choose('full')}>Full</MenuButton>
          <MenuButton onClick={() => choose('minimum')}>Minimum</MenuButton>
          {menuRow?.outcome === 'skipped' ? null : (
            <MenuButton onClick={() => choose('skip')}>Skip</MenuButton>
          )}
        </div>
      </Sheet>
    </main>
  );
}

function TodayScope({
  rows,
  canWrite,
  onCheck,
  onUncheck,
  onOpenMenu,
}: {
  readonly rows: readonly HabitRow[];
  readonly canWrite: boolean;
  readonly onCheck: (row: HabitRow) => void;
  readonly onUncheck: (row: HabitRow) => void;
  readonly onOpenMenu: (row: HabitRow) => void;
}) {
  if (rows.length === 0) {
    return <EmptyState headline="Nothing due today." detail="Habits appear here on the days their cadence falls on." />;
  }

  return (
    <ul className="flex flex-col">
      {rows.map((row) => (
        <TodayRow
          key={row.plan.habit.id}
          row={row}
          canWrite={canWrite}
          onCheck={() => onCheck(row)}
          onUncheck={() => onUncheck(row)}
          onOpenMenu={() => onOpenMenu(row)}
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

function MenuButton({
  children,
  onClick,
}: {
  readonly children: string;
  readonly onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex min-h-control-md items-center rounded-md px-space-3 text-left text-type-body text-text-primary ${FOCUS_RING}`}
    >
      {children}
    </button>
  );
}

/** Name, cadence · area · minimum, and the count — the row without an action. */
function AllRow({ row }: { readonly row: HabitRow }) {
  const { habit } = row.plan;
  const completed = row.compliance.full + row.compliance.minimum + row.compliance.repair;

  return (
    <li className="flex min-h-row-default items-center gap-space-3">
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="text-type-body text-text-primary">{habit.name}</span>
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
  onCheck,
  onUncheck,
  onOpenMenu,
}: {
  readonly row: HabitRow;
  readonly canWrite: boolean;
  readonly onCheck: () => void;
  readonly onUncheck: () => void;
  readonly onOpenMenu: () => void;
}) {
  const { habit } = row.plan;
  const [held, setHeld] = useState(false);
  const holdTimer = useRef<number | undefined>(undefined);
  const longPressed = useRef(false);

  const cancelHold = useCallback((): void => {
    if (holdTimer.current !== undefined) {
      window.clearTimeout(holdTimer.current);
      holdTimer.current = undefined;
    }
    setHeld(false);
  }, []);

  const startHold = useCallback((): void => {
    longPressed.current = false;
    setHeld(true);
    holdTimer.current = window.setTimeout(() => {
      holdTimer.current = undefined;
      longPressed.current = true;
      setHeld(false);
      haptic('mode-switch');
      onOpenMenu();
    }, HOLD_MS);
  }, [onOpenMenu]);

  const done =
    row.outcome === 'done_full' || row.outcome === 'done_minimum' || row.outcome === 'done_repair';
  const isMinimum = row.outcome === 'done_minimum';
  const skipped = row.outcome === 'skipped';
  const completed = row.compliance.full + row.compliance.minimum + row.compliance.repair;

  return (
    <li className={`flex min-h-row-default items-center gap-space-3 ${skipped ? 'opacity-60' : ''}`}>
      <button
        type="button"
        aria-pressed={done}
        aria-label={done ? `Uncheck ${habit.name}` : `Check ${habit.name}`}
        disabled={!canWrite}
        onPointerDown={startHold}
        onPointerUp={cancelHold}
        onPointerLeave={cancelHold}
        onPointerCancel={cancelHold}
        onContextMenu={(event) => {
          event.preventDefault();
          onOpenMenu();
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
            event.preventDefault();
            onOpenMenu();
          }
        }}
        onClick={() => {
          // A long press is not a tap: the menu already opened, and the click
          // that follows the release would otherwise toggle the day behind it.
          if (longPressed.current) {
            longPressed.current = false;
            return;
          }
          if (done) {
            onUncheck();
          } else {
            onCheck();
          }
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
          {skipped ? <span className="h-px w-space-3 bg-text-muted" /> : null}
        </span>
      </button>

      <div className="flex min-w-0 flex-1 flex-col">
        <span className="text-type-body text-text-primary">{habit.name}</span>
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
