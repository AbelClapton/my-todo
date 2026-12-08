import { createFileRoute, useNavigate } from '@tanstack/react-router';

import type { AttachmentTarget } from '@/domain/events/note';

import { NoteEditorScreen } from '@/ui/modes/notes/note-editor-screen';

/**
 * A new note (`05-modules/notes.md` §Empty states, ADR 0037).
 *
 * With no `to`, the note starts on today's Day. A detail screen's "Add note"
 * passes its own target as `to=task:<id>`, so the note is created there instead —
 * the one case where the default parent is not today.
 */
type NewNoteSearch = { to?: string };

const KINDS: readonly AttachmentTarget['type'][] = [
  'task',
  'event',
  'habit',
  'protocol',
  'day',
  'person',
];

export const Route = createFileRoute('/notes/new')({
  validateSearch: (search: Record<string, unknown>): NewNoteSearch =>
    typeof search['to'] === 'string' ? { to: search['to'] } : {},
  component: NewNoteRoute,
});

function NewNoteRoute() {
  const { to } = Route.useSearch();
  const navigate = useNavigate();
  const target = parseTarget(to);

  return (
    <NoteEditorScreen
      {...(target === undefined ? {} : { defaultTarget: target })}
      onDone={() => void navigate({ to: '/notes', search: { scope: 'recent' } })}
    />
  );
}

/** `task:01J…` → a target, or `undefined` for anything the picker could not produce. */
export function parseTarget(value: string | undefined): AttachmentTarget | undefined {
  if (value === undefined) {
    return undefined;
  }
  const [kind, ...rest] = value.split(':');
  const id = rest.join(':');
  if (id === '' || !KINDS.includes(kind as AttachmentTarget['type'])) {
    return undefined;
  }
  return { type: kind as AttachmentTarget['type'], id };
}
