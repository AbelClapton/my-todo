import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';

import { useLog } from '@/ui/data/use-log';

import { EventForm, type EventFormValues } from './event-form';
import { MissingEvent } from './event-detail-screen';
import { localMoment, useEvent } from './use-event';

/**
 * Edit event (`05-modules/calendar.md` §Surfaces — Event detail).
 *
 * It writes `calendar.updated`, which carries no Day: the projection derives the
 * Day from `start` (`projections/day-view.ts`), so moving an event across midnight
 * moves it in the Calendar without a second field to keep in step.
 *
 * **The duration is carried, not dropped.** An event with an end keeps its length
 * when the start moves; a start-only event stays start-only.
 */
export function EditEventScreen({ eventId }: { readonly eventId: string }) {
  const { append, status } = useLog();
  const { event } = useEvent(eventId);
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);

  if (event === undefined) {
    return status === 'ready' ? <MissingEvent /> : <main className="min-h-dvh" />;
  }

  if (event.source !== 'in_app') {
    return (
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-space-7 px-space-5 py-space-8">
        <h1 className="text-type-title-1 text-text-primary">{event.title}</h1>
        <p className="text-type-body text-text-secondary">
          This event is mirrored from your calendar. Edits are made at the source.
        </p>
      </main>
    );
  }

  const submit = async (values: EventFormValues): Promise<void> => {
    setSaving(true);
    const start = new Date(`${values.day}T${values.time}:00`);
    const durationMs =
      event.end === undefined ? undefined : Date.parse(event.end) - Date.parse(event.start);

    await append({
      type: 'calendar.updated',
      actor: { type: 'user' },
      payload: {
        event_id: event.id,
        title: values.title,
        start: start.toISOString(),
        ...(durationMs === undefined
          ? {}
          : { end: new Date(start.getTime() + durationMs).toISOString() }),
      },
    });
    await navigate({ to: '/event/$eventId', params: { eventId: event.id } });
  };

  return (
    <EventForm
      heading="Edit event"
      submitLabel="Save"
      initial={{ title: event.title, when: localMoment(event.start) }}
      busy={status !== 'ready' || saving}
      onBack={() => {
        void navigate({ to: '/event/$eventId', params: { eventId: event.id } });
      }}
      onSubmit={submit}
    />
  );
}
