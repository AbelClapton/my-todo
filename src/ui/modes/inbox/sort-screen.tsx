import { Link } from '@tanstack/react-router';
import { Archive, CalendarDays, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';

import { EmptyState } from '@/ui/components/empty-state';
import { ModeHeader } from '@/ui/components/mode-header';
import { Screen } from '@/ui/components/screen';
import { SectionHeader } from '@/ui/components/section-header';
import { SwipeSurface } from '@/ui/components/swipe-surface';
import { AttachSheet } from '@/ui/components/attach-sheet';
import { TOAST_HOLDS, Toast } from '@/ui/components/toast';
import { Button } from '@/ui/components/ui/button';
import { Card } from '@/ui/components/ui/card';
import { useInbox } from '@/ui/data/use-inbox';
import { useToday } from '@/ui/data/use-today';
import { useTaskWrites } from '@/ui/modes/tasks/use-task-writes';
import { iconSize } from '@/ui/tokens';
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
    <Screen width="narrow">
      <ModeHeader
        title="Sort the inbox"
        trailing={
          <Button asChild variant="ghost" size="sm">
            <Link to="/inbox">Done</Link>
          </Button>
        }
      />

      {task === undefined ? (
        <EmptyState
          headline="The inbox is sorted."
          detail="Every capture has a day, a someday, or a way out."
        />
      ) : (
        <>
          <SectionHeader
            index="01"
            title="Next capture"
            aside={
              <span className="text-type-footnote tabular-nums text-text-secondary">
                {inbox.tasks.length} left
              </span>
            }
          />

          <SwipeSurface
            variant="card"
            disabled={!canWrite}
            onSwipeRight={() => void act('today')}
            onSwipeLeft={() => void act('someday')}
            onSwipeUp={() => setAttaching(true)}
            onSwipeDown={() => void act('remove')}
          >
            <section aria-label="Next capture" className="flex flex-col">
              <Card className="flex min-h-row-rich items-center p-space-5">
                <p className="min-w-0 flex-1 text-type-title-3 text-text-primary">{task.title}</p>
              </Card>
            </section>
          </SwipeSurface>

          <div className="flex flex-col gap-space-2">
            <Button
              type="button"
              variant="secondary"
              size="lg"
              className="justify-start"
              onClick={() => void act('today')}
              disabled={!canWrite}
            >
              <CalendarDays size={iconSize['icon-sm']} aria-hidden />
              Today
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="lg"
              className="justify-start"
              onClick={() => void act('someday')}
              disabled={!canWrite}
            >
              <Archive size={iconSize['icon-sm']} aria-hidden />
              Someday
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="lg"
              className="justify-start text-danger-text"
              onClick={() => void act('remove')}
              disabled={!canWrite}
            >
              <Trash2 size={iconSize['icon-sm']} aria-hidden />
              Remove
            </Button>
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
    </Screen>
  );
}
