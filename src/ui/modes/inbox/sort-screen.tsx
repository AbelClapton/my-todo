import { Link } from '@tanstack/react-router';
import { useCallback, useEffect, useState } from 'react';

import { FOCUS_RING } from '@/ui/components/focus-ring';
import { SwipeSurface } from '@/ui/components/swipe-surface';
import { AttachSheet } from '@/ui/components/attach-sheet';
import { TOAST_HOLDS, Toast } from '@/ui/components/toast';
import { useInbox } from '@/ui/data/use-inbox';
import { useToday } from '@/ui/data/use-today';
import { useTaskWrites } from '@/ui/modes/tasks/use-task-writes';
import { BUILT_IN_AREA_IDS } from '@/domain/layers/area';

/**
 * The sort ritual (`06-flows/capture.md` §The sort ritual).
 *
 * *"A 60-second sweep of the inbox, one capture at a time"*: the card is the
 * oldest unclassified task, and every choice commits immediately — the ritual
 * saves no mid-sweep progress because there is no state to save.
 *
 * **Three of the four gestures are built.** Today, Someday and Remove are the
 * three a task can answer; Attach needs a Person, an Area, a Goal or a parent
 * task to attach to, and Areas and Goals are M4. Until then the fourth door is
 * absent rather than present and inert.
 *
 * The buttons are the gesture's required fallback, and the keyboard is the map's
 * own: `E`/`Space` (swipe right), `D` (swipe left), `X` (swipe down). The card's
 * swipe layer is not built yet — the buttons are the same three actions, so the
 * sweep works on a phone and a desktop alike.
 */
type Choice = 'today' | 'someday' | 'remove';
type ToastState = {
  readonly message: string;
  readonly undo: () => Promise<void>;
};

export function InboxSortScreen() {
  const { inbox, canWrite } = useInbox();
  const today = useToday();
  const writes = useTaskWrites();
  const [toast, setToast] = useState<ToastState | null>(null);
  const [attaching, setAttaching] = useState(false);

  const task = inbox.tasks[0];

  const act = useCallback(
    async (choice: Choice) => {
      if (task === undefined || !canWrite) {
        return;
      }
      const taskId = task.id;
      if (choice === 'today') {
        await writes.scheduleToDay(taskId, today);
        setToast({
          message: 'Scheduled for today. Undo?',
          undo: async () => {
            await writes.unschedule(taskId, today);
          },
        });
      } else if (choice === 'someday') {
        await writes.markSomeday(taskId);
        setToast({
          message: 'Moved to Someday. Undo?',
          undo: async () => {
            await writes.undoMarkSomeday(taskId);
          },
        });
      } else {
        await writes.archiveTask(taskId);
        setToast({
          message: 'Removed from Inbox. Undo?',
          undo: async () => {
            await writes.unarchiveTask(taskId);
          },
        });
      }
    },
    [canWrite, task, today, writes],
  );

  /**
   * Attach gives the capture a home, and that is a classification: the task
   * leaves the inbox because it now has an Area or a Person, which is what
   * `capture.md` means by "a sort-ritual gesture classifies".
   */
  const attach = useCallback(
    async (pick: { readonly areaId: string } | { readonly personId: string }) => {
      if (task === undefined || !canWrite) {
        return;
      }
      const taskId = task.id;
      setAttaching(false);
      if ('areaId' in pick) {
        await writes.reassignArea(taskId, pick.areaId);
        setToast({
          message: 'Attached to an Area. Undo?',
          undo: async () => {
            await writes.reassignArea(taskId, BUILT_IN_AREA_IDS.inbox);
          },
        });
      } else {
        await writes.linkPerson(taskId, pick.personId);
        setToast({
          message: 'Attached to a Person. Undo?',
          undo: async () => {
            await writes.unlinkPerson(taskId, pick.personId);
          },
        });
      }
    },
    [canWrite, task, writes],
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }
      const key = event.key.toLowerCase();
      if (key === 'e' || event.key === ' ') {
        event.preventDefault();
        void act('today');
      } else if (key === 'd') {
        event.preventDefault();
        void act('someday');
      } else if (key === 'a') {
        event.preventDefault();
        setAttaching(true);
      } else if (key === 'x') {
        event.preventDefault();
        void act('remove');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [act]);

  const dismissToast = useCallback(() => setToast(null), []);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col gap-space-6 px-space-5 py-space-8">
      <header className="flex items-center justify-between gap-space-3">
        <h1 className="text-type-title-1 text-text-primary">Sort the inbox</h1>
        <Link
          to="/inbox"
          className={`rounded-md text-type-subhead text-accent-text ${FOCUS_RING}`}
        >
          Done
        </Link>
      </header>

      {task === undefined ? (
        <section className="flex flex-col items-start gap-space-2">
          <h2 className="text-type-title-3 text-text-primary">The inbox is sorted.</h2>
          <p className="text-type-body text-text-secondary">
            Every capture has a day, a someday, or a way out.
          </p>
        </section>
      ) : (
        <>
          <p className="text-type-footnote tabular-nums text-text-secondary">
            {inbox.tasks.length} left
          </p>

          <SwipeSurface
            variant="card"
            disabled={!canWrite}
            onSwipeRight={() => void act('today')}
            onSwipeLeft={() => void act('someday')}
            onSwipeUp={() => setAttaching(true)}
            onSwipeDown={() => void act('remove')}
          >
            <section
              aria-label="Next capture"
              className="flex min-h-row-rich items-center rounded-lg border border-border-subtle bg-surface-1 p-space-5"
            >
              <p className="min-w-0 flex-1 text-type-title-3 text-text-primary">{task.title}</p>
            </section>
          </SwipeSurface>

          <div className="flex flex-col">
            <RitualButton onClick={() => void act('today')} disabled={!canWrite}>
              Today
            </RitualButton>
            <RitualButton onClick={() => void act('someday')} disabled={!canWrite}>
              Someday
            </RitualButton>
            <RitualButton onClick={() => void act('remove')} disabled={!canWrite}>
              Remove
            </RitualButton>
          </div>
        </>
      )}

      <AttachSheet
        open={attaching}
        onOpenChange={setAttaching}
        {...(task === undefined ? {} : { currentAreaId: task.area_id })}
        onPickArea={(areaId) => {
          void attach({ areaId });
        }}
        onPickPerson={(personId) => {
          void attach({ personId });
        }}
      />

      {toast === null ? null : (
        <Toast
          message={toast.message}
          holdMs={TOAST_HOLDS.undo}
          onDismiss={dismissToast}
          actionLabel="Undo"
          onAction={() => {
            void (async () => {
              await toast.undo();
              setToast(null);
            })();
          }}
        />
      )}
    </main>
  );
}

function RitualButton({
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
      className={`flex min-h-control-lg items-center rounded-md px-space-3 text-left text-type-body text-text-primary disabled:text-text-disabled ${FOCUS_RING}`}
    >
      {children}
    </button>
  );
}
