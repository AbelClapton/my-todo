import { Link } from '@tanstack/react-router';
import { Check } from 'lucide-react';

import { FOCUS_RING } from '@/ui/components/focus-ring';
import { useLog } from '@/ui/data/use-log';
import { haptic } from '@/ui/haptics';
import { iconSize } from '@/ui/tokens';

import { cadenceLabel } from './habits';
import { useHabitsToday, type HabitsTodayRow } from './use-habits';

/**
 * Habits mode, **Today** (`05-modules/habits.md` §Scopes).
 *
 * Today is the scope with an action on it: the checkbox is the whole surface, and
 * the `x/y` on the right is `habit_compliance` — the days the cadence scheduled,
 * not calendar days. All and History arrive with their own pass.
 *
 * **Tap checks full; tap again unchecks.** The long-press menu (Minimum, Skip) and
 * the detail screen are not drawn yet, and a half-drawn menu would be worse than
 * the two states the Day view already offers. The checkbox is the reversing
 * affordance (`08-decisions/0010-undo-exemptions.md`): no toast.
 */
export function HabitsMode() {
  const { append } = useLog();
  const { today, rows, canWrite } = useHabitsToday();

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
            />
          ))}
        </ul>
      )}
    </main>
  );
}

function HabitRow({
  row,
  canWrite,
  onCheck,
  onUncheck,
}: {
  readonly row: HabitsTodayRow;
  readonly canWrite: boolean;
  readonly onCheck: () => void;
  readonly onUncheck: () => void;
}) {
  const { habit } = row.plan;
  const done =
    row.outcome === 'done_full' || row.outcome === 'done_minimum' || row.outcome === 'done_repair';
  const isMinimum = row.outcome === 'done_minimum';
  const skipped = row.outcome === 'skipped';

  const completed = row.compliance.full + row.compliance.minimum + row.compliance.repair;

  return (
    <li className="flex min-h-row-default items-center gap-space-3">
      <button
        type="button"
        aria-pressed={done}
        aria-label={done ? `Uncheck ${habit.name}` : `Check ${habit.name}`}
        disabled={!canWrite}
        onClick={done ? onUncheck : onCheck}
        className="flex min-h-touch-min min-w-touch-min shrink-0 items-center justify-center"
      >
        <span
          aria-hidden
          className={[
            'flex h-control-xs w-control-xs items-center justify-center rounded-sm border',
            done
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
