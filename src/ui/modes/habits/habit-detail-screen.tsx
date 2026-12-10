import { Link } from '@tanstack/react-router';
import { ChevronLeft } from 'lucide-react';

import { ModeHeader } from '@/ui/components/mode-header';
import { Screen } from '@/ui/components/screen';
import { SectionHeader } from '@/ui/components/section-header';
import { Button } from '@/ui/components/ui/button';
import { useLog } from '@/ui/data/use-log';
import { NotesSection } from '@/ui/modes/notes/note-preview';
import { useNotesFor } from '@/ui/modes/notes/use-notes';
import { iconSize } from '@/ui/tokens';

import { habitMetaLabel } from './habits';
import { ComplianceStrip } from './compliance-strip';
import { useHabitDetail } from './use-habits';

/**
 * Habit detail (`05-modules/habits.md` §Surfaces — Habit detail).
 *
 * The doc's order is name, cadence, minimum-viable, Area, parent protocol, the
 * compliance chart, and history. **The parent protocol is absent, not stubbed**:
 * nothing can put a habit in a protocol before Phase 4, and a row that always
 * says "none" is a claim rather than a fact.
 *
 * The chart is the 28-day strip the History scope uses, and the counts beside it
 * are `habit_compliance`'s own — *"18 of 28 days"*, not a percentage, because
 * counts are honest (`§The habit row`). Streaks sit below as the display variant
 * they are, computed over **scheduled** days.
 */
export function HabitDetailScreen({ habitId }: { readonly habitId: string }) {
  const { status } = useLog();
  const detail = useHabitDetail(habitId);
  const notes = useNotesFor({ type: 'habit', id: habitId });

  if (detail.plan === undefined || detail.compliance === undefined || detail.streak === undefined) {
    return status === 'ready' ? <MissingHabit /> : <main className="min-h-dvh" />;
  }

  const { habit } = detail.plan;
  const counts = detail.compliance;
  const done = counts.full + counts.minimum + counts.repair;

  return (
    <Screen>
      <ModeHeader
        title={habit.name}
        leading={
          <Button asChild variant="ghost" size="icon">
            <Link to="/habits" aria-label="Back to habits">
              <ChevronLeft size={iconSize['icon-md']} aria-hidden />
            </Link>
          </Button>
        }
        trailing={
          <Button asChild variant="secondary" size="sm">
            <Link to="/habits/$habitId/edit" params={{ habitId: habit.id }}>
              Edit habit
            </Link>
          </Button>
        }
      />

      <p className="text-type-body text-text-secondary">
        {habitMetaLabel(habit.cadence, detail.areaName, habit.target, habit.minimum_viable)}
      </p>

      <section aria-label="Compliance" className="flex flex-col gap-space-2">
        <SectionHeader
          index="01"
          title="Last 28 days"
          aside={
            <span className="text-type-body tabular-nums text-text-primary">
              {done}/{counts.scheduled}
            </span>
          }
        />
        <p className="text-type-footnote text-text-secondary">
          {counts.full} full · {counts.minimum} minimum · {counts.repair} repair · {counts.skipped}{' '}
          skip · {counts.missed} missed · {counts.partial} partial
        </p>
        <ComplianceStrip cells={detail.cells} label={detail.label} />
      </section>

      <section aria-label="Streaks" className="flex flex-col gap-space-2">
        <SectionHeader index="02" title="Streaks" />
        <dl className="flex gap-space-7">
          <div className="flex flex-col">
            <dt className="text-type-footnote text-text-secondary">Current</dt>
            <dd className="text-type-title-1 tabular-nums text-text-primary">
              {detail.streak.current}
            </dd>
          </div>
          <div className="flex flex-col">
            <dt className="text-type-footnote text-text-secondary">Longest</dt>
            <dd className="text-type-title-1 tabular-nums text-text-primary">
              {detail.streak.longest}
            </dd>
          </div>
        </dl>
      </section>

      <NotesSection target={{ type: 'habit', id: habit.id }} notes={notes} />
    </Screen>
  );
}

export function MissingHabit() {
  return (
    <Screen>
      <h1 className="text-type-title-1 text-text-primary">Habit not found</h1>
      <p className="text-type-body text-text-secondary">This habit is not in the log.</p>
      <Button asChild variant="link" size="sm" className="self-start">
        <Link to="/habits">Back to habits</Link>
      </Button>
    </Screen>
  );
}
