import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { ulid } from 'ulid';

import { localDayOf } from '@/domain/day';

import { useLog } from '@/ui/data/use-log';

import { EventForm, type EventFormValues } from './event-form';

/**
 * The New event screen (`05-modules/calendar.md` §Surfaces — New event).
 *
 * The form itself is `EventForm`, shared with Edit event. **Two fields are
 * absent, not stubbed.** `with` opens the person picker (People is Phase 4) and
 * `note` *"is attached after the event exists"* — both belong to the Event detail
 * screen, which is where `05-modules/notes.md` attaches one.
 */
export function NewEventScreen() {
  const { append, status } = useLog();
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);

  const submit = async (values: EventFormValues): Promise<void> => {
    setSaving(true);
    // The instant is built from the *local* date and time the user chose, which
    // is the only reading of "tomorrow at 3" that means what they meant.
    const start = new Date(`${values.day}T${values.time}:00`);
    await append({
      type: 'calendar.created',
      actor: { type: 'user' },
      payload: {
        event_id: ulid(),
        title: values.title,
        start: start.toISOString(),
        all_day: false,
        day: localDayOf(start.toISOString(), -start.getTimezoneOffset()),
      },
    });
    await navigate({ to: '/' });
  };

  return (
    <EventForm
      heading="New event"
      submitLabel="Add event"
      busy={status !== 'ready' || saving}
      onBack={() => {
        void navigate({ to: '/' });
      }}
      onSubmit={submit}
    />
  );
}
