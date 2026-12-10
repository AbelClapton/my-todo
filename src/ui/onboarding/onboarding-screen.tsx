import { useNavigate } from '@tanstack/react-router';
import { Check, ChevronLeft } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ulid } from 'ulid';

import { SEEDED_AREAS } from '@/domain/layers/area';
import type { PendingEntry } from '@/domain/log/append';

import { AREA_GLYPHS } from '@/ui/components/area-glyph';
import { CHOICE_ROW, ChoiceMark } from '@/ui/components/choice-mark';
import { FOCUS_RING } from '@/ui/components/focus-ring';
import { TOAST_HOLDS, Toast } from '@/ui/components/toast';
import { Button } from '@/ui/components/ui/button';
import { useLog } from '@/ui/data/use-log';
import { haptic } from '@/ui/haptics';
import { cn } from '@/ui/lib/utils';
import { iconSize, NOTEBOOK_GRID } from '@/ui/tokens';

import {
  HABIT_PRESETS,
  areasBatch,
  firstTaskEntry,
  habitArea,
  habitEntry,
  landingDay,
  onboardingContext,
  planSkippedEntry,
  type CustomArea,
  type HabitPreset,
} from './batches';
import { markOnboardingSeen } from './seen';

/**
 * The seven-screen first run (`06-flows/onboarding.md`).
 *
 * The shape is the doc's, and the details that are easy to lose:
 *
 * - **A seven-segment progress indicator stays seven segments**, filled in
 *   `accent-default` as the user advances.
 * - **"Skip" sits in the action block, directly beneath the primary action** on
 *   screens 2–5; screen 1's decline is "Just let me in" and screen 6's is "Not
 *   now", in the same place.
 * - **The primary action is the last thing on the page**, full width, at
 *   `control-lg`, and it is the only primary action on any screen.
 * - **Back is available on screens 2–6**; screen 7 is the landing, which carries
 *   no chrome because there is nowhere left to go — so arriving at 7 navigates.
 * - **Nothing animates on arrival.** The only motion in the flow is motion the
 *   user caused, which here means none: no entrance transitions are drawn.
 *
 * **Screen 6 offers "Not now" only.** Its other action is *"Connect calendar"*,
 * and the calendar integration is Phase 7: a control that cannot connect anything
 * is worse than a control that has not arrived, so the screen says what is
 * missing rather than drawing a dead button. The consent sentences are the doc's.
 */

const STEP_COUNT = 7;

type OnboardingScreenProps = { readonly step: number };

export function OnboardingScreen({ step }: OnboardingScreenProps) {
  const { append, status, entries } = useLog();
  const navigate = useNavigate();

  const [selected, setSelected] = useState<readonly string[]>(() =>
    SEEDED_AREAS.map((area) => area.id),
  );
  const [customAreas, setCustomAreas] = useState<readonly CustomArea[]>([]);
  const [adding, setAdding] = useState(false);
  const [customName, setCustomName] = useState('');
  const [habit, setHabit] = useState<HabitPreset | null>(null);
  const [taskTitle, setTaskTitle] = useState('');
  const [task, setTask] = useState<{ readonly id: string; readonly title: string } | null>(null);
  const [completedEntryId, setCompletedEntryId] = useState<string | null>(null);
  const [undoing, setUndoing] = useState(false);
  const [showUndo, setShowUndo] = useState(false);
  const [busy, setBusy] = useState(false);

  const context = useMemo(() => onboardingContext(entries), [entries]);
  const canWrite = status === 'ready' && !busy;

  const go = useCallback(
    (next: number) => {
      void navigate({ to: '/welcome', search: { step: next } });
    },
    [navigate],
  );

  const write = useCallback(
    async (batch: readonly PendingEntry[]): Promise<void> => {
      for (const entry of batch) {
        await append(entry);
      }
    },
    [append],
  );

  const seedAreas = useCallback(async (): Promise<void> => {
    await write(
      areasBatch({
        selectedSeedIds: selected,
        custom: customAreas,
        existingAreaIds: context.existingAreaIds,
      }),
    );
  }, [context.existingAreaIds, customAreas, selected, write]);

  /**
   * The landing, and the only place the flow finishes. **Skipping is not
   * "incomplete setup"**: it seeds the Areas that are selected at that moment,
   * suppresses today's morning plan, and lands on the Day. Partial setup is
   * preserved and nothing is deleted (`§The skip path`).
   */
  const land = useCallback(async (): Promise<void> => {
    setBusy(true);
    try {
      await seedAreas();
      const today = landingDay(new Date());
      const alreadySkipped = entries.some(
        (entry) =>
          entry.type === 'day.plan_skipped' &&
          entry.payload.day === today &&
          entry.payload.kind === 'morning',
      );
      if (!alreadySkipped) {
        await append(planSkippedEntry(today));
      }
      markOnboardingSeen();
      await navigate({ to: '/' });
    } finally {
      setBusy(false);
    }
  }, [append, entries, navigate, seedAreas]);

  const toggleArea = useCallback((areaId: string): void => {
    setSelected((current) =>
      current.includes(areaId) ? current.filter((id) => id !== areaId) : [...current, areaId],
    );
  }, []);

  const addArea = useCallback((): void => {
    const name = customName.trim();
    if (name === '') {
      return;
    }
    setCustomAreas((current) => [...current, { id: ulid(), name }]);
    setCustomName('');
    setAdding(false);
  }, [customName]);

  const addTask = useCallback(async (): Promise<void> => {
    setBusy(true);
    try {
      const entry = await append(firstTaskEntry(taskTitle));
      if (entry.type === 'task.created') {
        setTask({ id: entry.payload.task_id, title: entry.payload.title });
        go(5);
      }
    } finally {
      setBusy(false);
    }
  }, [append, go, taskTitle]);

  const completeTask = useCallback(async (): Promise<void> => {
    if (task === null || completedEntryId !== null) {
      return;
    }
    const entry = await append({
      type: 'task.completed',
      actor: { type: 'user' },
      payload: { task_id: task.id, completed_at: new Date().toISOString() },
    });
    haptic('completion');
    setCompletedEntryId(entry.id);
    setShowUndo(true);
  }, [append, completedEntryId, task]);

  const undoCompletion = useCallback(async (): Promise<void> => {
    if (task === null || completedEntryId === null) {
      return;
    }
    setUndoing(true);
    try {
      await append({
        type: 'task.uncompleted',
        actor: { type: 'user' },
        compensation_for: completedEntryId,
        payload: { task_id: task.id },
      });
      setCompletedEntryId(null);
      setShowUndo(false);
    } finally {
      setUndoing(false);
    }
  }, [append, completedEntryId, task]);

  // Screen 7 is the landing: no chrome, and arriving there lands.
  useEffect(() => {
    if (step >= STEP_COUNT) {
      void navigate({ to: '/' });
    }
  }, [navigate, step]);

  const fade = step >= STEP_COUNT;

  return (
    <main
      style={NOTEBOOK_GRID}
      className="mx-auto flex min-h-dvh w-full max-w-lg flex-col gap-space-7 px-space-5 py-space-8"
    >
      {fade ? null : (
        <header className="flex items-center gap-space-4">
          <div
            role="progressbar"
            aria-label={`Step ${step} of ${STEP_COUNT}`}
            aria-valuenow={step}
            aria-valuemin={1}
            aria-valuemax={STEP_COUNT}
            className="flex flex-1 gap-space-1"
          >
            {Array.from({ length: STEP_COUNT }, (_, index) => (
              <span
                key={index}
                className={`h-space-1 flex-1 rounded-full ${
                  index < step ? 'bg-accent-default' : 'bg-surface-3'
                }`}
              />
            ))}
          </div>
          {step > 1 ? (
            <button
              type="button"
              aria-label="Back"
              onClick={() => go(step - 1)}
              className={`flex min-h-touch-min min-w-touch-min items-center justify-center rounded-md text-text-secondary ${FOCUS_RING}`}
            >
              <ChevronLeft size={iconSize['icon-xs']} aria-hidden />
            </button>
          ) : null}
        </header>
      )}

      <div className="flex flex-1 flex-col justify-center gap-space-6">
        {step === 1 ? (
          <h1 className="text-type-display text-text-primary">
            A system for running small experiments on your own life.
          </h1>
        ) : null}

        {step === 2 ? (
          <>
            <h1 className="text-type-title-1 text-text-primary">
              Which parts of your life do you want to track?
            </h1>
            <ul className="flex flex-wrap gap-space-2">
              {SEEDED_AREAS.map((area) => {
                const Glyph = AREA_GLYPHS.get(area.id);
                const on = selected.includes(area.id);
                return (
                  <li key={area.id}>
                    <button
                      type="button"
                      aria-pressed={on}
                      onClick={() => toggleArea(area.id)}
                      className={`flex min-h-control-md items-center gap-space-2 rounded-full border px-space-4 text-type-subhead ${FOCUS_RING} ${
                        on
                          ? 'border-accent-default bg-accent-subtle text-accent-text'
                          : 'border-border-default text-text-secondary'
                      }`}
                    >
                      {Glyph === undefined ? null : (
                        <Glyph size={iconSize['icon-xs']} aria-hidden />
                      )}
                      {area.name}
                    </button>
                  </li>
                );
              })}
              <li>
                <span className="flex min-h-control-md items-center rounded-full border border-dashed border-border-default px-space-4 text-type-subhead text-text-secondary">
                  Inbox · always on
                </span>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setAdding((current) => !current)}
                  aria-expanded={adding}
                  className={`flex min-h-control-md items-center rounded-full border border-border-default px-space-4 text-type-subhead text-text-secondary ${FOCUS_RING}`}
                >
                  Add
                </button>
              </li>
            </ul>
            {customAreas.length === 0 ? null : (
              <ul className="flex flex-wrap gap-space-2">
                {customAreas.map((area) => (
                  <li key={area.id}>
                    <span className="flex min-h-control-md items-center rounded-full border border-accent-default bg-accent-subtle px-space-4 text-type-subhead text-accent-text">
                      {area.name}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {adding ? (
              <div className="flex gap-space-3">
                <input
                  value={customName}
                  onChange={(event) => setCustomName(event.target.value)}
                  aria-label="New Area name"
                  placeholder="Name an Area"
                  className={`h-control-lg flex-1 rounded-md border border-border-default bg-bg-sunken px-space-4 text-type-body text-text-primary ${FOCUS_RING}`}
                />
                <button
                  type="button"
                  onClick={addArea}
                  disabled={customName.trim() === ''}
                  className={`h-control-lg rounded-md border border-border-default px-space-4 text-type-subhead text-text-primary disabled:text-text-disabled ${FOCUS_RING}`}
                >
                  Add
                </button>
              </div>
            ) : null}
            <p className="text-type-footnote text-text-secondary">
              Inbox is where anything uncategorized lands. It cannot be archived.
            </p>
          </>
        ) : null}

        {step === 3 ? (
          <>
            <h1 className="text-type-title-1 text-text-primary">Pick one habit to start.</h1>
            <div className="flex flex-col overflow-hidden rounded-lg border border-border-default">
              {HABIT_PRESETS.map((preset) => {
                const on = habit?.name === preset.name;
                return (
                  <Button
                    key={preset.name}
                    type="button"
                    variant="ghost"
                    aria-pressed={on}
                    onClick={() => setHabit(preset)}
                    className={cn(CHOICE_ROW, on && 'bg-surface-2')}
                  >
                    <ChoiceMark selected={on} />
                    <span className="flex-1 text-left text-type-body text-text-primary">
                      {preset.name}
                    </span>
                    <span className="text-type-footnote text-text-secondary">{preset.minimum}</span>
                  </Button>
                );
              })}
            </div>
          </>
        ) : null}

        {step === 4 ? (
          <>
            <h1 className="text-type-title-1 text-text-primary">
              What&rsquo;s one thing you need to do today?
            </h1>
            <input
              value={taskTitle}
              onChange={(event) => setTaskTitle(event.target.value)}
              autoFocus
              aria-label="One thing to do today"
              className={`h-control-lg rounded-md border border-border-default bg-bg-sunken px-space-5 text-type-body text-text-primary ${FOCUS_RING}`}
            />
          </>
        ) : null}

        {step === 5 && task !== null ? (
          <>
            <h1 className="text-type-title-1 text-text-primary">That&rsquo;s the loop.</h1>
            <div className="flex min-h-row-default items-center gap-space-3">
              <button
                type="button"
                aria-pressed={completedEntryId !== null}
                aria-label={
                  completedEntryId === null ? `Complete ${task.title}` : `${task.title} is done`
                }
                disabled={undoing}
                onClick={() => void completeTask()}
                className="flex min-h-touch-min min-w-touch-min shrink-0 items-center justify-center"
              >
                <span
                  aria-hidden
                  className={
                    completedEntryId === null
                      ? 'flex h-control-xs w-control-xs items-center justify-center rounded-sm border border-border-strong bg-surface-1'
                      : 'flex h-control-xs w-control-xs items-center justify-center rounded-sm border border-accent-default bg-accent-default text-on-fill'
                  }
                >
                  {completedEntryId === null ? null : (
                    <Check size={iconSize['icon-xs']} aria-hidden />
                  )}
                </span>
              </button>
              <span className="min-w-0 flex-1 text-type-body text-text-primary">{task.title}</span>
            </div>
          </>
        ) : null}

        {step === 6 ? (
          <>
            <h1 className="text-type-title-1 text-text-primary">
              Want to connect your calendar?
            </h1>
            <p className="text-type-body text-text-primary">
              Your events will appear in the app. Two-way sync. You can disconnect anytime.
            </p>
            <p className="text-type-footnote text-text-secondary">
              Calendar sync is not available yet. The app works without it, and in-app events
              appear on the Day.
            </p>
          </>
        ) : null}
      </div>

      {fade ? null : (
        <div className="flex flex-col gap-space-3">
          {step === 1 ? (
            <Primary onClick={() => go(2)} disabled={!canWrite}>
              Get started
            </Primary>
          ) : null}
          {step === 2 ? (
            <Primary
              onClick={() => {
                void (async () => {
                  setBusy(true);
                  try {
                    await seedAreas();
                    go(3);
                  } finally {
                    setBusy(false);
                  }
                })();
              }}
              disabled={!canWrite}
            >
              Next
            </Primary>
          ) : null}
          {step === 3 ? (
            <Primary
              onClick={() => {
                void (async () => {
                  setBusy(true);
                  try {
                    if (habit !== null && !context.existingHabitNames.has(habit.name)) {
                      await append(habitEntry(habit, habitArea(selected)));
                    }
                    go(4);
                  } finally {
                    setBusy(false);
                  }
                })();
              }}
              disabled={!canWrite || habit === null}
            >
              Next
            </Primary>
          ) : null}
          {step === 4 ? (
            <Primary
              onClick={() => void addTask()}
              disabled={!canWrite || taskTitle.trim() === ''}
            >
              Add it
            </Primary>
          ) : null}
          {step === 5 ? (
            <Primary onClick={() => go(6)} disabled={completedEntryId === null || undoing}>
              Continue
            </Primary>
          ) : null}
          {step === 6 ? (
            <Primary onClick={() => void land()} disabled={!canWrite}>
              Not now
            </Primary>
          ) : null}

          {step === 1 ? (
            <Decline onClick={() => void land()} disabled={!canWrite}>
              Just let me in
            </Decline>
          ) : null}
          {step >= 2 && step <= 5 ? (
            <Decline onClick={() => void land()} disabled={!canWrite}>
              Skip
            </Decline>
          ) : null}
        </div>
      )}

      {step === 5 && showUndo && completedEntryId !== null ? (
        <Toast
          message="Completed. Undo?"
          holdMs={TOAST_HOLDS.undo}
          onDismiss={() => setShowUndo(false)}
          actionLabel="Undo"
          onAction={() => void undoCompletion()}
        />
      ) : null}
    </main>
  );
}

function Primary({
  children,
  onClick,
  disabled,
}: {
  readonly children: string;
  readonly onClick: () => void;
  readonly disabled: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`min-h-control-lg rounded-lg bg-accent-default px-space-5 text-type-subhead text-on-fill disabled:opacity-40 ${FOCUS_RING}`}
    >
      {children}
    </button>
  );
}

function Decline({
  children,
  onClick,
  disabled,
}: {
  readonly children: string;
  readonly onClick: () => void;
  readonly disabled: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`min-h-touch-comfortable rounded-md px-space-4 text-type-subhead text-text-secondary disabled:opacity-40 ${FOCUS_RING}`}
    >
      {children}
    </button>
  );
}
