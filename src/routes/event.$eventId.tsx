import { Outlet, createFileRoute } from '@tanstack/react-router';

/**
 * The layout for one event: the detail at `/event/$eventId` and the form at
 * `/event/$eventId/edit` are siblings under it, so the path stays a hierarchy while
 * each screen replaces the other rather than stacking.
 */
export const Route = createFileRoute('/event/$eventId')({
  component: EventLayout,
});

function EventLayout() {
  return <Outlet />;
}
