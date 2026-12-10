import { Link } from '@tanstack/react-router';
import { ChevronLeft } from 'lucide-react';

import type { Note } from '@/domain/atoms/note';
import type { Task } from '@/domain/atoms/task';

import { CaptureField, useCaptureReveal } from '@/ui/components/capture-field';
import { EmptyState } from '@/ui/components/empty-state';
import { FOCUS_RING } from '@/ui/components/focus-ring';
import { ModeHeader } from '@/ui/components/mode-header';
import { Screen } from '@/ui/components/screen';
import { SectionHeader } from '@/ui/components/section-header';
import { TOAST_HOLDS, Toast } from '@/ui/components/toast';
import { Button } from '@/ui/components/ui/button';
import { useCaptureNote } from '@/ui/data/use-capture-note';
import { useInbox } from '@/ui/data/use-inbox';
import { iconSize, rowHeight } from '@/ui/tokens';

/**
 * The inbox (`06-flows/capture.md` §The inbox).
 *
 * *"A list of unparsed notes and unclassified tasks"*, and the two are drawn
 * apart because they leave by different doors: a task is classified by a gesture
 * (the sort ritual) and a note by editing it. The screen says so instead of
 * pretending one list has one rule.
 *
 * Capture works here like it does on any other list the matrix grants pull ↓ to:
 * raw text becomes an unparsed note, which lands in the section below the field.
 */
export function InboxScreen() {
  const { inbox } = useInbox();
  const capture = useCaptureReveal();
  const noteCapture = useCaptureNote();

  const empty = inbox.tasks.length === 0 && inbox.notes.length === 0;

  return (
    <Screen width="wide">
      <ModeHeader
        title="Inbox"
        leading={
          <Button asChild variant="ghost" size="icon">
            <Link to="/tasks" aria-label="Back to tasks">
              <ChevronLeft size={iconSize['icon-md']} aria-hidden />
            </Link>
          </Button>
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

      <div className="flex flex-col gap-space-6" {...capture.pullProps}>
        {empty ? (
          <EmptyState
            headline="The inbox is empty."
            detail="A capture waits here until it has a type, a date, or a note to attach to."
          />
        ) : (
          <>
            {inbox.tasks.length === 0 ? null : (
              <section aria-label="Tasks" className="flex flex-col gap-space-2">
                <SectionHeader title="Tasks" />
                <ul className="flex flex-col">
                  {inbox.tasks.map((task) => (
                    <TaskCaptureRow key={task.id} task={task} />
                  ))}
                </ul>
              </section>
            )}

            {inbox.notes.length === 0 ? null : (
              <section aria-label="Notes" className="flex flex-col gap-space-2">
                <SectionHeader title="Notes" />
                <ul className="flex flex-col">
                  {inbox.notes.map((note) => (
                    <NoteCaptureRow key={note.id} note={note} />
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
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

function TaskCaptureRow({ task }: { readonly task: Task }) {
  return (
    <li
      style={{ minHeight: rowHeight['row-default'] }}
      className="flex items-center border-b border-border-subtle last:border-b-0"
    >
      <Link
        to="/task/$taskId"
        params={{ taskId: task.id }}
        className={`min-w-0 flex-1 py-space-3 text-type-body text-text-primary ${FOCUS_RING}`}
      >
        {task.title}
      </Link>
    </li>
  );
}

function NoteCaptureRow({ note }: { readonly note: Note }) {
  return (
    <li
      style={{ minHeight: rowHeight['row-default'] }}
      className="flex items-center border-b border-border-subtle last:border-b-0"
    >
      <Link
        to="/notes/$noteId"
        params={{ noteId: note.id }}
        className={`min-w-0 flex-1 py-space-3 text-type-body text-text-primary ${FOCUS_RING}`}
      >
        {note.title ?? note.body}
      </Link>
    </li>
  );
}
