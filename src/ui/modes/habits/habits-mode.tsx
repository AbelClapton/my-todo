import { Link } from '@tanstack/react-router';
import { Check } from 'lucide-react';
import { useCallback, useRef, useState } from 'react';

import { FOCUS_RING } from '@/ui/components/focus-ring';
import { Sheet } from '@/ui/components/sheet';
import { useLog } from '@/ui/data/use-log';
import { haptic } from '@/ui/haptics';
import { iconSize } from '@/ui/tokens';

import { cadenceLabel } from './habits';
import { useHabitsToday, type HabitsTodayRow } from './use-habits';

/**
 * Habits mode, **Today** (`05-modules/habits.md` §Scopes).
 *
 * Today is the scope with an action on it, and the doc gives it three
 * affordances — **full · minimum · skip**:
 *
 * - **Tap the checkbox** checks full; tapping again unchecks. The checkbox is
 *   the reversing affordance (`08-decisions/0010-undo-exemptions.md`), so there
 *   is no undo toast.
 * - **Long-press the checkbox** (400ms, per §Long-press feel) opens the mini-menu
 *   the doc gives it. `08-decisions`-free detail: a light haptic fires as the
 *   menu appears, and the checkbox scales to 0.97 while held — the app's only
 *   scale.
 * - **`Cmd+Enter` on the focused checkbox** is the keyboard form of long-press
 *   (`03-experience/gesture-vocabulary.md` §Keyboard equivalents).
 *
 * The menu is a sheet at every width. The gesture doc asks for a popover above
 * phone width, and that is an anchored primitive the app does not have yet; a
 * sheet is the same menu with a different seam, rather than a second control.
 *
 * All and History arrive with their own pass.
 */

/** §Long-press feel: 400ms before the menu appears. */
const HOLD_MS = 400;

type MenuChoice = 'full' | 'minimum' | 'skip';

export function HabitsMode() {
  const { append } = useLog();
  const { today, rows, canWrite } = useHabitsToday();
  const [menuHabitId, setMenuHabitId] = useState<string | null>(null);

  const menuRow = rows.find((row) => row.plan.habit.id === menuHabitId) ?? null;

  const check = (row: HabitsTodayRow): void => {
    haptic('completion');
    void append({
      type: 'habit.checked',
      actor: { type: 'user' },
      payload: { habit_id: row.plan.habit.id, day: today, version: 'full' },
    });
  };

  const uncheck = (row: HabitsTodayRow): void => {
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
      <header className="flex items-center justify-between gap-space-3">
        <h1 className="text-type-title-1 text-text-primary">Habits</h1>
        <Link
          to="/habits/new"
          aria-label="New habit"
          className={`flex min-h-touch-min items-center justify-center rounded-md border border-border-default px-space-4 text-type-subhead text-text-primary ${FOCUS_RING}`}
        >
          +
        </Link>
      </header>

      {rows.length === 0 ? (
        <section className="flex flex-col items-start gap-space-2">
          <h2 className="text-type-title-3 text-text-primary">Nothing due today.</h2>
          <p className="text-type-body text-text-secondary">
            Habits appear here on the days their cadence falls on.
          </p>
          <Link
            to="/habits/new"
            className={`rounded-md text-type-subhead text-accent-text ${FOCUS_RING}`}
          >
            Add a habit
          </Link>
        </section>
      ) : (
        <ul className="flex flex-col">
          {rows.map((row) => (
            <HabitRow
              key={row.plan.habit.id}
              row={row}
              canWrite={canWrite}
              onCheck={() => check(row)}
              onUncheck={() => uncheck(row)}
              onOpenMenu={() => setMenuHabitId(row.plan.habit.id)}
            />
          ))}
        </ul>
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

function HabitRow({
  row,
  canWrite,
  onCheck,
  onUncheck,
  onOpenMenu,
}: {
  readonly row: HabitsTodayRow;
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
