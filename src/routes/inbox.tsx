import { Outlet, createFileRoute } from '@tanstack/react-router';

/**
 * The layout for the inbox: the list at `/inbox` and the sort ritual at
 * `/inbox/sort` are siblings under it, so the path stays a hierarchy while each
 * screen replaces the other rather than stacking.
 */
export const Route = createFileRoute('/inbox')({
  component: InboxLayout,
});

function InboxLayout() {
  return <Outlet />;
}
