import { createFileRoute } from '@tanstack/react-router';

import { EventDetailScreen } from '@/ui/modes/calendar/event-detail-screen';

/**
 * The Event detail, opened by tapping an event on the Day
 * (`05-modules/calendar.md` §Surfaces — Event detail).
 */
export const Route = createFileRoute('/event/$eventId/')({
  component: EventDetailRoute,
});

function EventDetailRoute() {
  const { eventId } = Route.useParams();
  return <EventDetailScreen eventId={eventId} />;
}
