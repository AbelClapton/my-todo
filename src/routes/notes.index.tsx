import { createFileRoute, useNavigate } from '@tanstack/react-router';

import type { NoteScope } from '@/projections/note-list';
import { NotesMode } from '@/ui/modes/notes/notes-mode';

/**
 * Notes mode (`05-modules/notes.md`). The scope is search state so the mode's
 * scope control is linkable and the back button undoes it — the rule the Calendar
 * and Habits modes already follow. The filters and the keyword field are
 * component state: a reading distance, not a destination.
 */
type NotesSearch = { scope?: NoteScope };

export const Route = createFileRoute('/notes/')({
  validateSearch: (search: Record<string, unknown>): NotesSearch => ({
    scope:
      search['scope'] === 'all' ? 'all' : search['scope'] === 'daily' ? 'daily' : 'recent',
  }),
  component: NotesRoute,
});

function NotesRoute() {
  const { scope } = Route.useSearch();
  const navigate = useNavigate();

  return (
    <NotesMode
      scope={scope ?? 'recent'}
      onScopeChange={(next) => {
        void navigate({ to: '/notes', search: { scope: next } });
      }}
    />
  );
}
