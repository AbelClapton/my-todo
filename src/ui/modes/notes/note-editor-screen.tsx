import { useCallback, useEffect, useRef, useState } from 'react';
import { ulid } from 'ulid';

import type { AttachmentTarget } from '@/domain/events/note';

import { FOCUS_RING } from '@/ui/components/focus-ring';
import { Sheet } from '@/ui/components/sheet';
import { Toast, TOAST_HOLDS } from '@/ui/components/toast';
import { useLog } from '@/ui/data/use-log';

import { AttachmentPicker } from './attachment-picker';
import { useAttachmentLabel, useNote, useToday } from './use-notes';

/**
 * The note editor (`05-modules/notes.md` §Surfaces).
 *
 * **No save button, and no 5-second tick.** Every write belongs to the editing
 * **session** that opened with this screen, and the session writes on blur, on
 * close, on the app being backgrounded, and — while the editor stays open — at
 * most once per 60 seconds of typing, which is the crash bound (ADR 0035). A
 * session whose text has not changed writes nothing at all.
 *
 * **A new note starts on today's Day** (ADR 0037): the chip reads "→ Today"
 * before the first keystroke, the first save creates the note there, and the
 * chip moves it as a `note.reattached`.
 *
 * **The session is the reversal.** "Undo edits" re-states the body the note had
 * when the editor opened — Invariant 1's reachable affordance, not a toast,
 * because nothing discrete happened to attach a toast to (ADR 0035).
 */

/** ADR 0035's crash bound: one write per minute of typing, at most. */
const CHECKPOINT_MS = 60_000;
const TICK_MS = 5_000;

export type NoteEditorScreenProps = {
  readonly noteId?: string;
  /** A detail screen's "Add note" names its own target. */
  readonly defaultTarget?: AttachmentTarget;
  readonly onDone: () => void;
};

export function NoteEditorScreen({ noteId, defaultTarget, onDone }: NoteEditorScreenProps) {
  const { append } = useLog();
  const today = useToday();
  const label = useAttachmentLabel();
  const { note, canWrite } = useNote(noteId ?? '');

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [target, setTarget] = useState<AttachmentTarget>(
    defaultTarget ?? { type: 'day', id: today },
  );
  const [createdId, setCreatedId] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  /** The move a five-second toast can take back (`note.reattached` is undoable). */
  const [moved, setMoved] = useState<{ readonly from: AttachmentTarget; readonly to: AttachmentTarget } | null>(
    null,
  );

  const session = useRef(ulid());
  const titleRef = useRef('');
  const bodyRef = useRef('');
  const targetRef = useRef(target);
  const written = useRef({ title: '', body: '' });
  const initial = useRef<{ readonly title?: string; readonly body: string } | undefined>(undefined);
  const created = useRef<string | null>(null);
  const creating = useRef<Promise<string | null> | null>(null);
  const flushing = useRef<Promise<void> | null>(null);
  const lastFlush = useRef(0);
  const initialized = useRef(false);

  // An existing note fills the fields once the log has loaded. A new note starts
  // empty and writes nothing until something is typed.
  useEffect(() => {
    if (noteId === undefined || initialized.current || note === undefined) {
      return;
    }
    initialized.current = true;
    const loadedTitle = note.title ?? '';
    setTitle(loadedTitle);
    setBody(note.body);
    setTarget(note.attached_to);
    titleRef.current = loadedTitle;
    bodyRef.current = note.body;
    targetRef.current = note.attached_to;
    written.current = { title: loadedTitle, body: note.body };
    initial.current = {
      ...(note.title === undefined ? {} : { title: note.title }),
      body: note.body,
    };
    created.current = note.id;
    setCreatedId(note.id);
  }, [note, noteId]);

  /**
   * Create the note if it does not exist yet (ADR 0037).
   *
   * It is created **on the target the editor opened with**: today's Day from the
   * Notes mode, and the entity itself from a detail screen's "Add note" — those
   * entry points name their own parent and no Day is involved.
   *
   * The in-flight promise is memoised rather than only checking
   * `created.current`, because a blur and a chip tap can both ask before either
   * write returns, and two `note.created` entries for one editor is a bug the
   * log cannot undo.
   */
  const ensureCreated = useCallback(async (): Promise<string | null> => {
    if (created.current !== null) {
      return created.current;
    }
    // The log has not loaded an existing note yet; writing now would create a
    // second one beside it.
    if (noteId !== undefined) {
      return null;
    }
    if (creating.current === null) {
      const id = ulid();
      const attached = targetRef.current;
      // Snapshot before the await: what the log receives is what `written` must
      // record, or a keystroke that lands mid-write makes the next flush think
      // the new text is already saved.
      const snapshot = { title: titleRef.current, body: bodyRef.current };
      creating.current = (async (): Promise<string | null> => {
        await append({
          type: 'note.created',
          actor: { type: 'user' },
          payload: {
            note_id: id,
            body: snapshot.body,
            ...(snapshot.title === '' ? {} : { title: snapshot.title }),
            attached_to: attached,
          },
        });
        created.current = id;
        setCreatedId(id);
        written.current = snapshot;
        return id;
      })();
    }
    return creating.current;
  }, [append, noteId]);

  /**
   * Write the session's text.
   *
   * **A flush that arrives while another is in flight waits for it and then
   * re-reads the fields**, rather than returning early. Returning early is what
   * loses text: the blur that fires as the user taps Close and the Close that
   * fires a millisecond later both ask, and the second one's text is the newest.
   */
  const flush = useCallback(async (): Promise<void> => {
    if (flushing.current !== null) {
      await flushing.current;
    }

    const current = { title: titleRef.current, body: bodyRef.current };
    if (current.title === written.current.title && current.body === written.current.body) {
      return;
    }

    const run = (async (): Promise<void> => {
      if (created.current === null) {
        await ensureCreated();
        return;
      }
      await append({
        type: 'note.edited',
        actor: { type: 'user' },
        payload: {
          note_id: created.current,
          body: current.body,
          ...(current.title === '' ? {} : { title: current.title }),
          session: session.current,
        },
      });
      written.current = current;
      lastFlush.current = Date.now();
    })();

    flushing.current = run;
    try {
      await run;
    } finally {
      if (flushing.current === run) {
        flushing.current = null;
      }
    }
  }, [append, ensureCreated]);

  // The four boundaries: hidden, closed, blurred (the fields call `flush`), and
  // the minute-long checkpoint a long session needs.
  useEffect(() => {
    const onHidden = (): void => {
      if (document.visibilityState === 'hidden') {
        void flush();
      }
    };
    document.addEventListener('visibilitychange', onHidden);
    const timer = window.setInterval(() => {
      if (Date.now() - lastFlush.current >= CHECKPOINT_MS) {
        void flush();
      }
    }, TICK_MS);
    return () => {
      document.removeEventListener('visibilitychange', onHidden);
      window.clearInterval(timer);
      void flush();
    };
  }, [flush]);

  const undo = async (): Promise<void> => {
    const first = initial.current;
    if (first === undefined || created.current === null) {
      return;
    }
    await append({
      type: 'note.edited',
      actor: { type: 'user' },
      payload: {
        note_id: created.current,
        body: first.body,
        ...(first.title === undefined || first.title === '' ? {} : { title: first.title }),
        session: ulid(),
      },
    });
    const restored = first.title ?? '';
    setTitle(restored);
    setBody(first.body);
    titleRef.current = restored;
    bodyRef.current = first.body;
    written.current = { title: restored, body: first.body };
    setMenuOpen(false);
  };

  const pick = async (next: AttachmentTarget): Promise<void> => {
    setPickerOpen(false);
    const from = targetRef.current;
    if (next.type === from.type && next.id === from.id) {
      return;
    }
    const id = await ensureCreated();
    if (id === null) {
      return;
    }
    await append({
      type: 'note.reattached',
      actor: { type: 'user' },
      payload: { note_id: id, from, to: next },
    });
    targetRef.current = next;
    setTarget(next);
    setMoved({ from, to: next });
  };

  const undoMove = async (): Promise<void> => {
    const move = moved;
    setMoved(null);
    if (move === undefined || move === null || created.current === null) {
      return;
    }
    await append({
      type: 'note.reattached',
      actor: { type: 'user' },
      payload: { note_id: created.current, from: move.to, to: move.from },
    });
    targetRef.current = move.from;
    setTarget(move.from);
  };

  const close = async (): Promise<void> => {
    try {
      // A failed write must not trap the user in the editor: the flush is the
      // last thing the session does, and the way out does not depend on it.
      await flush();
    } finally {
      onDone();
    }
  };

  const canUndo = createdId !== null && initial.current !== undefined;

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col gap-space-4 px-space-5 py-space-8">
      <header className="flex items-center justify-between gap-space-3">
        <button
          type="button"
          onClick={() => void close()}
          className={`min-h-touch-min rounded-md text-type-subhead text-accent-text ${FOCUS_RING}`}
        >
          Notes
        </button>
        <button
          type="button"
          aria-label="Note actions"
          onClick={() => setMenuOpen(true)}
          className={`min-h-touch-min min-w-touch-min rounded-md text-type-title-3 text-text-secondary ${FOCUS_RING}`}
        >
          …
        </button>
      </header>

      <input
        aria-label="Title"
        placeholder="Title"
        value={title}
        disabled={!canWrite}
        onChange={(event) => {
          setTitle(event.target.value);
          titleRef.current = event.target.value;
        }}
        onBlur={() => void flush()}
        className={`h-control-lg rounded-md bg-bg-base text-type-title-2 text-text-primary placeholder:text-text-muted ${FOCUS_RING}`}
      />

      <button
        type="button"
        onClick={() => setPickerOpen(true)}
        className={`min-h-touch-min self-start rounded-md text-type-footnote text-accent-text ${FOCUS_RING}`}
      >
        → {label(target)}
      </button>

      <textarea
        aria-label="Body"
        placeholder="Write anything…"
        value={body}
        disabled={!canWrite}
        onChange={(event) => {
          setBody(event.target.value);
          bodyRef.current = event.target.value;
        }}
        onBlur={() => void flush()}
        className={`min-h-row-hero flex-1 resize-none rounded-md bg-bg-base text-type-body text-text-primary placeholder:text-text-muted ${FOCUS_RING}`}
      />

      <p className="text-type-caption text-text-secondary">Saved as you write.</p>

      <Sheet
        open={menuOpen}
        onOpenChange={setMenuOpen}
        title={title === '' ? 'This note' : title}
        {...(createdId === null ? { description: 'Nothing written yet.' } : {})}
      >
        <div className="flex flex-col px-space-3 pb-space-4 pt-space-3">
          <button
            type="button"
            disabled={!canUndo}
            onClick={() => void undo()}
            className={`flex min-h-control-md items-center rounded-md px-space-3 text-left text-type-body text-text-primary disabled:text-text-disabled ${FOCUS_RING}`}
          >
            Undo edits
          </button>
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              setPickerOpen(true);
            }}
            className={`flex min-h-control-md items-center rounded-md px-space-3 text-left text-type-body text-text-primary ${FOCUS_RING}`}
          >
            Move to…
          </button>
        </div>
      </Sheet>

      <AttachmentPicker
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        current={target}
        onPick={(next) => void pick(next)}
      />

      {moved === null ? null : (
        <Toast
          message="Moved. Undo?"
          holdMs={TOAST_HOLDS.undo}
          onDismiss={() => setMoved(null)}
          actionLabel="Undo"
          onAction={() => void undoMove()}
        />
      )}
    </main>
  );
}
