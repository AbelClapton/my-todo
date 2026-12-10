import type { ComplianceState } from '@/domain/atoms/habit';

import type { ComplianceCell } from '@/projections/habit-cells';

/**
 * The compliance strip (`05-modules/habits.md` §Compliance chart).
 *
 * One cell per **scheduled** day, so a weekly habit's strip is its four Mondays
 * rather than twenty-eight days of noise. Five states, drawn with the doc's
 * tokens:
 *
 * | State | Ground | Ring |
 * |---|---|---|
 * | full | `success-default` | — |
 * | minimum | `success-subtle` | `success-default` |
 * | partial | `success-subtle` | **dashed** `success-default` |
 * | repair | `surface-1` | `accent-default` |
 * | skip | `surface-3` | — |
 * | missed | `surface-1` | `border-strong` |
 *
 * **Skip and missed are 1.19:1 apart in colour**, which the doc measures and
 * refuses to leave to colour — so a skip carries a dash as well, the same shape
 * the checkbox uses. A partial day (ADR 0040) shares minimum's ground, so it is
 * told apart by a **dashed** ring rather than a solid one. The strip is
 * `role="img"` with one sentence instead of ninety labels; the cells themselves
 * are `aria-hidden`.
 */

export function ComplianceStrip({
  cells,
  label,
}: {
  readonly cells: readonly ComplianceCell[];
  readonly label: string;
}) {
  if (cells.length === 0) {
    return null;
  }

  return (
    <div role="img" aria-label={label} className="flex gap-px">
      {cells.map((cell) => (
        <span
          key={cell.day}
          aria-hidden
          className={`flex h-space-6 flex-1 items-center justify-center rounded-sm border ${groundFor(cell.state)}`}
        >
          {cell.state === 'skipped' ? <span className="h-px w-full bg-text-muted" /> : null}
        </span>
      ))}
    </div>
  );
}

function groundFor(state: ComplianceState): string {
  switch (state) {
    case 'done_full':
      return 'border-success-default bg-success-default';
    case 'done_minimum':
      return 'border-success-default bg-success-subtle';
    case 'partial':
      return 'border-dashed border-success-default bg-success-subtle';
    case 'done_repair':
      return 'border-accent-default bg-surface-1';
    case 'skipped':
      return 'border-border-default bg-surface-3';
    case 'missed':
      return 'border-border-strong bg-surface-1';
  }
}
