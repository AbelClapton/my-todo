import { useCallback, useState } from 'react';
import { ulid } from 'ulid';

import { unparsedNote } from '@/domain/capture';

import { useLog } from '@/ui/data/use-log';
import { useToday } from '@/ui/data/use-today';

/**
 * Capture, on the lists that are not the Tasks list.
 *
 * *"Capture never requires the user to pick a type"* and Tier 1 has not arrived,
 * so the raw text becomes an unparsed note attached to today's Day
 * (`06-flows/capture.md` §The pipeline, low-confidence band). The Tasks list is
 * the one surface that decides, because a task is what that module is for.
 *
 * `captured` is the confirmation toast's state: *"Captured to Inbox"*, a
 * two-second hold with nothing to undo (`03-experience/components.md`).
 */
export type CaptureNote = {
  readonly canWrite: boolean;
  readonly capture: (text: string) => Promise<void>;
  readonly captured: boolean;
  readonly dismissCaptured: () => void;
};

export function useCaptureNote(): CaptureNote {
  const { append, status } = useLog();
  const today = useToday();
  const [captured, setCaptured] = useState(false);

  const capture = useCallback(
    async (text: string): Promise<void> => {
      await append({
        type: 'note.created',
        actor: { type: 'user' },
        payload: unparsedNote(text, ulid(), today),
      });
      setCaptured(true);
    },
    [append, today],
  );

  const dismissCaptured = useCallback(() => setCaptured(false), []);

  return { canWrite: status === 'ready', capture, captured, dismissCaptured };
}
