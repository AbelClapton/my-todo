import { Outlet, createFileRoute } from '@tanstack/react-router';

/**
 * The layout for Habits: the Today list at `/habits` and the creation form at
 * `/habits/new` are siblings under it, so the path stays a hierarchy while each
 * screen replaces the other rather than stacking.
 */
export const Route = createFileRoute('/habits')({
  component: HabitsLayout,
});

function HabitsLayout() {
  return <Outlet />;
}
