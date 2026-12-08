import { createFileRoute, useNavigate } from '@tanstack/react-router';

import { NoteEditorScreen } from '@/ui/modes/notes/note-editor-screen';

/** The note editor, reached from the list or from a note preview anywhere. */
export const Route = createFileRoute('/notes/$noteId')({
  component: NoteRoute,
});

function NoteRoute() {
  const { noteId } = Route.useParams();
  const navigate = useNavigate();

  return (
    <NoteEditorScreen
      noteId={noteId}
      onDone={() => void navigate({ to: '/notes', search: { scope: 'recent' } })}
    />
  );
}
