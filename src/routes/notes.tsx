import { Outlet, createFileRoute } from '@tanstack/react-router';

/**
 * The layout for Notes: the list at `/notes`, the editor at `/notes/$noteId`,
 * and a new note at `/notes/new`. They are siblings under it, so a path stays a
 * hierarchy while each screen replaces the other rather than stacking.
 */
export const Route = createFileRoute('/notes')({
  component: NotesLayout,
});

function NotesLayout() {
  return <Outlet />;
}
