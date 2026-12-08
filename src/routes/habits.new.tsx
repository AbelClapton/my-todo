import { createFileRoute } from '@tanstack/react-router';

import { HabitFormScreen } from '@/ui/modes/habits/habit-form-screen';

/**
 * Manual habit creation, reached from the `+` in the Habits header
 * (`05-modules/habits.md` §Habit creation).
 */
export const Route = createFileRoute('/habits/new')({
  component: NewHabitRoute,
});

function NewHabitRoute() {
  return <HabitFormScreen />;
}
