import { createFileRoute, useNavigate } from '@tanstack/react-router';

import { HabitsMode, type HabitsScope } from '@/ui/modes/habits/habits-mode';

/**
 * Habits mode (`05-modules/habits.md`). The scope is search state so the mode's
 * scope control is linkable and the back button undoes it, the same rule the
 * Calendar's zoom follows.
 */
type HabitsSearch = { scope?: HabitsScope };

export const Route = createFileRoute('/habits/')({
  validateSearch: (search: Record<string, unknown>): HabitsSearch => ({
    scope:
      search['scope'] === 'all' ? 'all' : search['scope'] === 'history' ? 'history' : 'today',
  }),
  component: HabitsRoute,
});

function HabitsRoute() {
  const { scope } = Route.useSearch();
  const navigate = useNavigate();

  return (
    <HabitsMode
      scope={scope ?? 'today'}
      onScopeChange={(next) => {
        void navigate({ to: '/habits', search: { scope: next } });
      }}
    />
  );
}
