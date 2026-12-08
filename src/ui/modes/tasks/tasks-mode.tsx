import { Link } from '@tanstack/react-router';
import { useCallback, useEffect, useState } from 'react';

import type { Task } from '@/domain/atoms/task';
import type { DateString } from '@/domain/ids';
import type { TaskListRow, TaskScope } from '@/projections/task-list';

import { CaptureField, useCaptureReveal } from '@/ui/components/capture-field';
import { AttachSheet } from '@/ui/components/attach-sheet';
import { FOCUS_RING } from '@/ui/components/focus-ring';
import { useLog } from '@/ui/data/use-log';
import { haptic } from '@/ui/haptics';
import { usePrefersReducedMotion } from '@/ui/use-reduced-motion';

import { DeferSheet } from './defer-sheet';
import { reschedulePayload } from './defer-options';
import { formatDay } from '@/ui/format';
import { EMPTY_STATES, type EmptyState } from './empty-states';
import { COMPLETION_MS, TaskRow } from './task-row';
import { TOAST_HOLDS, Toast } from '@/ui/components/toast';
import { useTaskWrites } from './use-task-writes';
import { useAreaNames, useTasks } from './use-tasks';

/**
 * The Tasks mode: four scopes, a capture field, and the list.
 *
 * `05-modules/tasks.md`'s invariant for the module is that it is *"a list of
 * things with a completion state"* rather than a project manager, and the two
 * things this screen must never do are implied by its empty states — offer an
 * action where there is nothing to repair, and read as a prompt to fill the
 * Someday pile.
 */

const SCOPES: readonly TaskScope[] = ['today', 'next', 'someday', 'all'];

const SCOPE_LABELS: Readonly<Record<TaskScope, string>> = {
  today: 'Today',
  next: 'Next',
  someday: 'Someday',
  all: 'All',
};

type ToastState = {
  readonly message: string;
  readonly holdMs: number;
  /**
   * The reversal. Every mutating action carries one, because Invariant 1 is
   * about the action rather than about the toast: the copy differs by action and
   * the undo does not (`01-foundation/principles.md`, ADR 0010).
   */
  readonly undo?: () => Promise<void>;
};

/**
 * What to say when there is no durable storage — and it is two different things.
 *
 * The second is the one worth naming. OPFS allows **one access handle per file**,
 * so a second tab cannot open the log and neither can a reload that arrives
 * before the previous document has let go. "This browser gave the app no
 * storage" would be false in that case and would send the user looking for a
 * setting; naming the tab tells them what to do about it.
 */
const STORAGE_NOTICES: Readonly<Record<'no_opfs' | 'in_use', string>> = {
  no_opfs: 'This browser gave the app no storage, so the log will not survive a reload.',
  in_use: 'Another tab of this app has the log open, so this tab’s log will not survive a reload.',
};

export function TasksMode() {
  const [scope, setScope] = useState<TaskScope>('today');
  const [toast, setToast] = useState<ToastState | null>(null);
  /** The row mid-exit. The log write waits for the animation to finish. */
  const [completing, setCompleting] = useState<TaskListRow | null>(null);
  /** The task the defer sheet is about, or `null` when it is closed. */
  const [deferring, setDeferring] = useState<Task | null>(null);
  /** The task the attach sheet is about, or `null` when it is closed. */
  const [attaching, setAttaching] = useState<Task | null>(null);
  const capture = useCaptureReveal();
  const reduced = usePrefersReducedMotion();

  const { rows, today } = useTasks(scope);
  const areaName = useAreaNames();
  const { storageReason } = useLog();
  const {
    canWrite,
    createTask,
    completeTask,
    uncompleteTask,
    undoCompletion,
    deferTask,
    restoreSchedule,
    markSomeday,
    undoMarkSomeday,
    reassignArea,
    linkPerson,
    unlinkPerson,
  } = useTaskWrites();

  const dismissToast = useCallback(() => {
    setToast(null);
  }, []);

  const handleCapture = useCallback(
    async (text: string) => {
      if (!canWrite) {
        return;
      }
      await createTask(text);
      // The confirmation toast: a two-second hold and **no action**, because
      // there is nothing to undo (`03-experience/components.md`).
      setToast({ message: 'Captured to Inbox', holdMs: TOAST_HOLDS.confirm });
    },
    [canWrite, createTask],
  );

  /**
   * Completion runs in the order `05-modules/tasks.md` §Completion gives it:
   * the haptic fires at the moment of commit, the animation plays, and **the
   * entry is appended when it ends** — which is also why the row is held in
   * `completing` rather than disappearing on the first render.
   */
  const handleToggle = useCallback(
    async (row: TaskListRow) => {
      if (!canWrite) {
        return;
      }
      // The checkbox is a toggle: on a completed row the same tap reopens it.
      if (row.task.state === 'completed') {
        await uncompleteTask(row.task.id);
        return;
      }
      if (completing !== null) {
        return;
      }
      haptic('completion');
      setCompleting(row);
    },
    [canWrite, completing, uncompleteTask],
  );

  useEffect(() => {
    if (completing === null) {
      return;
    }
    const row = completing;
    const timer = window.setTimeout(
      () => {
        void (async () => {
          const entry = await completeTask(row.task.id);
          // "Completed. Undo?" is the copy `06-flows/completion.md` specifies for
          // the five-second undo toast, which is how Invariant 1 holds: every
          // completion is undoable, and the undo is a compensation rather than a
          // deletion.
          setCompleting(null);
          setToast({
            message: 'Completed. Undo?',
            holdMs: TOAST_HOLDS.undo,
            undo: () => undoCompletion(row.task.id, entry.id),
          });
        })();
      },
      reduced ? 0 : COMPLETION_MS,
    );
    return () => window.clearTimeout(timer);
  }, [completing, completeTask, reduced, undoCompletion]);

  /**
   * Swipe left opens the sheet, and opening a sheet is the **mode-switch**
   * haptic — *"Open sheet | Mode switch | Sheet entry (200ms)"*
   * (`03-experience/haptic-vocabulary.md` §Pairing table).
   */
  const openDefer = useCallback((task: Task) => {
    haptic('mode-switch');
    setDeferring(task);
  }, []);

  const handleDefer = useCallback(
    async (task: Task, day: DateString) => {
      if (!canWrite) {
        return;
      }
      // The snapshot is the undo: re-stating the pair the task had is a
      // compensation built from the event's own vocabulary.
      const restoration = reschedulePayload(task, task.defer);
      await deferTask(task, day);
      setDeferring(null);
      setToast({
        message: `Deferred to ${formatDay(day)}. Undo?`,
        holdMs: TOAST_HOLDS.undo,
        undo: async () => {
          await restoreSchedule(restoration);
        },
      });
    },
    [canWrite, deferTask, restoreSchedule],
  );

  const handleSomeday = useCallback(
    async (task: Task) => {
      if (!canWrite) {
        return;
      }
      await markSomeday(task.id);
      setDeferring(null);
      setToast({
        message: 'Moved to Someday. Undo?',
        holdMs: TOAST_HOLDS.undo,
        undo: async () => {
          await undoMarkSomeday(task.id);
        },
      });
    },
    [canWrite, markSomeday, undoMarkSomeday],
  );

  const handleAttach = useCallback(
    async (task: Task, pick: { readonly areaId: string } | { readonly personId: string }) => {
      if (!canWrite) {
        return;
      }
      setAttaching(null);
      if ('areaId' in pick) {
        await reassignArea(task.id, pick.areaId);
        setToast({
          message: 'Attached to an Area. Undo?',
          holdMs: TOAST_HOLDS.undo,
          undo: async () => {
            await reassignArea(task.id, task.area_id);
          },
        });
      } else {
        await linkPerson(task.id, pick.personId);
        setToast({
          message: 'Attached to a Person. Undo?',
          holdMs: TOAST_HOLDS.undo,
          undo: async () => {
            await unlinkPerson(task.id, pick.personId);
          },
        });
      }
    },
    [canWrite, linkPerson, reassignArea, unlinkPerson],
  );

  const handleUndo = useCallback(async () => {    const undo = toast?.undo;
    if (undo === undefined) {
      return;
    }
    // "Undo | Mode switch | Toast dismissal" — the same tick as opening a sheet.
    haptic('mode-switch');
    await undo();
    setToast(null);
  }, [toast]);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col gap-space-6 px-space-5 py-space-8">
      <div className="flex items-center justify-between gap-space-3">
        <h1 className="text-type-title-1 text-text-primary">Tasks</h1>
        {/* The inbox's one door before the command palette exists: `capture.md`
            puts it "in the Tasks mode, as a filter". */}
        <Link
          to="/inbox"
          className={`rounded-md text-type-subhead text-accent-text ${FOCUS_RING}`}
        >
          Inbox
        </Link>
      </div>

      <ScopeControl scope={scope} onChange={setScope} />

      <CaptureField
        label="Capture a task"
        disabled={!canWrite}
        onSubmit={(text) => {
          void handleCapture(text);
        }}
        focusKey={capture.focusKey}
      />

      {storageReason === 'ok' ? null : (
        // A status line, not a repair: nothing is failing and nothing can be
        // retried. It exists because a log that empties on reload looks
        // identical to one that does not, right up until it matters.
        //
        // The log stays `ok` until it has actually asked for storage, so this
        // says nothing while the WASM compiles. An earlier version keyed on "not
        // persistent" and accused the browser of having no storage before the
        // question had been put to it.
        <p className="text-type-footnote text-text-secondary">{STORAGE_NOTICES[storageReason]}</p>
      )}

      <div className="flex flex-col gap-space-6" {...capture.pullProps}>
        {rows.length === 0 ? (
          <EmptyStateBlock
            state={EMPTY_STATES[scope]}
            isToday={scope === 'today'}
            onAction={capture.reveal}
          />
        ) : (
          <ul className="flex flex-col">
            {rows.map((row) => (
              <TaskRow
                key={row.task.id}
                row={row}
                areaName={areaName(row.task.area_id)}
                completing={completing?.task.id === row.task.id}
                onToggleDone={() => {
                  void handleToggle(row);
                }}
                onDefer={() => {
                  openDefer(row.task);
                }}
                onAttach={() => {
                  setAttaching(row.task);
                }}
                onSomeday={() => {
                  void handleSomeday(row.task);
                }}
              />
            ))}
          </ul>
        )}
      </div>

      <DeferSheet
        task={deferring}
        today={today}
        onClose={() => {
          setDeferring(null);
        }}
        onDefer={(task, day) => {
          void handleDefer(task, day);
        }}
        onSomeday={(task) => {
          void handleSomeday(task);
        }}
      />

      <AttachSheet
        open={attaching !== null}
        onOpenChange={(open) => {
          if (!open) {
            setAttaching(null);
          }
        }}
        {...(attaching === null ? {} : { currentAreaId: attaching.area_id })}
        onPickArea={(areaId) => {
          if (attaching !== null) {
            void handleAttach(attaching, { areaId });
          }
        }}
        onPickPerson={(personId) => {
          if (attaching !== null) {
            void handleAttach(attaching, { personId });
          }
        }}
      />

      {toast === null ? null : (
        <Toast
          message={toast.message}
          holdMs={toast.holdMs}
          onDismiss={dismissToast}
          {...(toast.undo === undefined
            ? {}
            : {
                actionLabel: 'Undo',
                onAction: () => {
                  void handleUndo();
                },
              })}
        />
      )}
    </main>
  );
}

/**
 * A segmented control at `control-sm` (`03-experience/components.md`).
 *
 * The **visual** pill is `control-sm` (32px) and the **hit area** is
 * `touch-min` (44px), which is how the token doc says a control smaller than the
 * minimum is handled: "padding or a transparent hit area fills the difference".
 * Both live here as two elements because one element cannot be two heights.
 */
function ScopeControl({
  scope,
  onChange,
}: {
  readonly scope: TaskScope;
  readonly onChange: (next: TaskScope) => void;
}) {
  return (
    <div role="radiogroup" aria-label="Scope" className="flex items-center gap-space-2">
      {SCOPES.map((option) => {
        const isSelected = option === scope;
        return (
          <button
            key={option}
            type="button"
            role="radio"
            aria-checked={isSelected}
            onClick={() => onChange(option)}
            className={`flex min-h-touch-min min-w-touch-min flex-1 items-center justify-center rounded-sm border border-transparent px-space-2 ${FOCUS_RING}`}
          >
            <span
              className={
                isSelected
                  ? 'flex h-control-sm w-full items-center justify-center rounded-sm bg-surface-3 text-type-subhead text-text-primary'
                  : 'flex h-control-sm w-full items-center justify-center rounded-sm text-type-subhead text-text-secondary'
              }
            >
              {SCOPE_LABELS[option]}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/**
 * The form is `03-experience/states.md`'s: a `type-display` headline, one line in
 * `text-secondary`, one action, `space-10` padding, static, and no glyph.
 *
 * The action **repairs the cause of the emptiness**, which is why the Someday
 * pile renders none: an empty parking lot is an answer, not a dead end, so there
 * is nothing to repair and offering *Capture something* there would be the one
 * thing that scope must never do.
 */
function EmptyStateBlock({
  state,
  isToday,
  onAction,
}: {
  readonly state: EmptyState;
  readonly isToday: boolean;
  readonly onAction: () => void;
}) {
  return (
    <div className="flex flex-col items-center gap-space-4 p-space-10 text-center">
      <p className="text-type-display text-text-primary">{state.headline}</p>
      <p className="max-w-prose text-type-body text-text-secondary">{state.detail}</p>
      {isToday ? (
        // Today's detail line is deliberate: capture puts a task in Inbox, not
        // on today, so the line says what actually puts one here. It is
        // `text-secondary` because it is text a user reads — `text-muted` is the
        // placeholder-and-disabled token, and only those may sit under 4.5:1
        // (`03-experience/design-tokens.md` §Colour).
        <p className="text-type-footnote text-text-secondary">
          Capture puts a task in Inbox, not on today.
        </p>
      ) : null}
      {state.action === 'capture' ? (
        <button
          type="button"
          onClick={onAction}
          className={`h-control-md rounded-md border border-transparent bg-accent-default px-space-5 text-type-subhead text-on-fill ${FOCUS_RING}`}
        >
          Capture something
        </button>
      ) : null}
    </div>
  );
}
