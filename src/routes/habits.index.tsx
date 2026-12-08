import { createFileRoute } from '@tanstack/react-router';

import { HabitsMode } from '@/ui/modes/habits/habits-mode';

/**
 * Habits mode (`05-modules/habits.md`). Today is the scope built, and it is the
 * mode's default — the other two arrive with their own pass.
 */
export const Route = createFileRoute('/habits/')({
  component: HabitsRoute,
});

function HabitsRoute() {
  return <HabitsMode />;
}
