import { createFileRoute } from '@tanstack/react-router';

import { HabitEditScreen } from '@/ui/modes/habits/habit-edit-screen';

/**
 * Edit habit, reached from the habit detail's Edit action
 * (`05-modules/habits.md` §Habit detail).
 */
export const Route = createFileRoute('/habits/$habitId/edit')({
  component: HabitEditRoute,
});

function HabitEditRoute() {
  const { habitId } = Route.useParams();
  return <HabitEditScreen habitId={habitId} />;
}
