import { createFileRoute } from '@tanstack/react-router';

import { HabitDetailScreen } from '@/ui/modes/habits/habit-detail-screen';

/**
 * Habit detail, reached by tapping a habit's name in any scope
 * (`05-modules/habits.md` §Surfaces).
 */
export const Route = createFileRoute('/habits/$habitId/')({
  component: HabitDetailRoute,
});

function HabitDetailRoute() {
  const { habitId } = Route.useParams();
  return <HabitDetailScreen habitId={habitId} />;
}
