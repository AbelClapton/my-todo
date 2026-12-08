import { Link } from '@tanstack/react-router';

import { FOCUS_RING } from '@/ui/components/focus-ring';
import { useLog } from '@/ui/data/use-log';
import { formatDay } from '@/ui/format';
import { NotesSection } from '@/ui/modes/notes/note-preview';
import { useNotesFor } from '@/ui/modes/notes/use-notes';

import { localClock, useEvent } from './use-event';

/**
 * The Event detail (`05-modules/calendar.md` §Surfaces — Event detail).
 *
 * *"It is a screen, not a sheet"*, and the doc says why: the view offers Tier 2
 * and the person picker, so a sheet-hosted detail would be dismissed by the very
 * action it offers. Those actions are Phase 3/4 and are **absent, not stubbed**;
 * what the view carries is the title and the time, which is the order the doc
 * gives for the thirty seconds before a meeting.
 *
 * **An Edit action appears for in-app events only.** A mirrored event carries its
 * freshness annotation instead and says that it is edited at the source — there
 * are no mirrors before Phase 7, but the branch is the doc's rule rather than a
 * stub, so the first mirrored event renders correctly.
 */
export function EventDetailScreen({ eventId }: { readonly eventId: string }) {
  const { status } = useLog();
  const { event } = useEvent(eventId);
  const notes = useNotesFor({ type: 'event', id: eventId });

  // The first paint has no data because the log is local and opens in the browser
  // (`02-architecture/local-first.md`), so an absent event means "not read yet"
  // until the log says it is ready.
  if (event === undefined) {
    return status === 'ready' ? <MissingEvent /> : <main className="min-h-dvh" />;
  }

  const time =
    event.end === undefined
      ? `${formatDay(event.day)} · ${localClock(event.start)}`
      : `${formatDay(event.day)} · ${localClock(event.start)}–${localClock(event.end)}`;

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col gap-space-7 px-space-5 py-space-8">
      <div className="flex flex-col gap-space-2">
        <h1 className="text-type-title-1 text-text-primary">{event.title}</h1>
        <p className="text-type-body text-text-secondary">
          {event.all_day ? `${formatDay(event.day)} · All day` : time}
        </p>
        {event.source === 'in_app' ? null : (
          <p className="text-type-footnote text-text-secondary">
            Mirrored from your calendar. Edits are made at the source.
          </p>
        )}
      </div>

      <NotesSection target={{ type: 'event', id: event.id }} notes={notes} />

      <div className="flex flex-col gap-space-3">
        {event.source === 'in_app' ? (
          <Link
            to="/event/$eventId/edit"
            params={{ eventId: event.id }}
            className={`flex min-h-control-lg items-center justify-center rounded-md border border-border-default px-space-4 text-type-subhead text-text-primary ${FOCUS_RING}`}
          >
            Edit
          </Link>
        ) : null}
        <Link
          to="/"
          search={{ view: 'day', date: event.day }}
          className={`flex min-h-control-lg items-center justify-center rounded-md px-space-4 text-type-subhead text-text-secondary ${FOCUS_RING}`}
        >
          Back to the day
        </Link>
      </div>
    </main>
  );
}

export function MissingEvent() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col gap-space-7 px-space-5 py-space-8">
      <h1 className="text-type-title-1 text-text-primary">Event not found</h1>
      <p className="text-type-body text-text-secondary">This event is not in the log.</p>
      <Link
        to="/"
        className={`self-start rounded-md text-type-subhead text-accent-text ${FOCUS_RING}`}
      >
        Back to the Calendar
      </Link>
    </main>
  );
}
