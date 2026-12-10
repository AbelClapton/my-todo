import { Outlet, createFileRoute } from '@tanstack/react-router';

/**
 * The layout for one habit: the detail at `/habits/$habitId` and the form at
 * `/habits/$habitId/edit` are siblings under it, so the path stays a hierarchy
 * while each screen replaces the other rather than stacking.
 */
export const Route = createFileRoute('/habits/$habitId')({
  component: HabitLayout,
});

function HabitLayout() {
  return <Outlet />;
}
