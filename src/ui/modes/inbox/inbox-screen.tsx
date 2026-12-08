import { Link } from '@tanstack/react-router';

import type { Note } from '@/domain/atoms/note';
import type { Task } from '@/domain/atoms/task';

import { CaptureField, useCaptureReveal } from '@/ui/components/capture-field';
import { FOCUS_RING } from '@/ui/components/focus-ring';
import { TOAST_HOLDS, Toast } from '@/ui/components/toast';
import { useCaptureNote } from '@/ui/data/use-capture-note';
import { useInbox } from '@/ui/data/use-inbox';
import { rowHeight } from '@/ui/tokens';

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
    <main className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col gap-space-6 px-space-5 py-space-8">
      <h1 className="text-type-title-1 text-text-primary">Inbox</h1>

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
          <section className="flex flex-col items-start gap-space-2">
            <h2 className="text-type-title-3 text-text-primary">The inbox is empty.</h2>
            {/* The one thing an empty state must not do here is read as a
                prompt: leaving a capture in the inbox is a supported outcome
                (`capture.md` §The outcome this list omits). */}
            <p className="text-type-body text-text-secondary">
              A capture waits here until it has a type, a date, or a note to attach to.
            </p>
          </section>
        ) : (
          <>
            {inbox.tasks.length === 0 ? null : (
              <section aria-labelledby="inbox-tasks" className="flex flex-col gap-space-2">
                <h2 id="inbox-tasks" className="text-type-title-3 text-text-primary">
                  Tasks
                </h2>
                <ul className="flex flex-col">
                  {inbox.tasks.map((task) => (
                    <TaskCaptureRow key={task.id} task={task} />
                  ))}
                </ul>
              </section>
            )}

            {inbox.notes.length === 0 ? null : (
              <section aria-labelledby="inbox-notes" className="flex flex-col gap-space-2">
                <h2 id="inbox-notes" className="text-type-title-3 text-text-primary">
                  Notes
                </h2>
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
    </main>
  );
}

function TaskCaptureRow({ task }: { readonly task: Task }) {
  return (
    <li style={{ minHeight: rowHeight['row-default'] }} className="flex items-center">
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
    <li style={{ minHeight: rowHeight['row-default'] }} className="flex items-center">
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
