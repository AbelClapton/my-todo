import { createFileRoute } from '@tanstack/react-router';

import { EditEventScreen } from '@/ui/modes/calendar/edit-event-screen';

/**
 * Edit event, reached from the Event detail's Edit action for in-app events
 * (`05-modules/calendar.md` §Surfaces).
 */
export const Route = createFileRoute('/event/$eventId/edit')({
  component: EditEventRoute,
});

function EditEventRoute() {
  const { eventId } = Route.useParams();
  return <EditEventScreen eventId={eventId} />;
}
