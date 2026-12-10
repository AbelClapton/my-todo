import { Link } from '@tanstack/react-router';
import { useCallback, useMemo, useState } from 'react';

import type { AttachmentTarget } from '@/domain/events/note';
import type { AttachmentKind, NoteListRow, NoteScope } from '@/projections/note-list';

import { FOCUS_RING } from '@/ui/components/focus-ring';
import { CaptureField, useCaptureReveal } from '@/ui/components/capture-field';
import { EmptyState as EmptyStatePanel } from '@/ui/components/empty-state';
import { ModeHeader } from '@/ui/components/mode-header';
import { Screen } from '@/ui/components/screen';
import { SectionHeader } from '@/ui/components/section-header';
import { ThemeToggle } from '@/ui/components/theme-toggle';
import { Button } from '@/ui/components/ui/button';
import { Input } from '@/ui/components/ui/input';
import { SegmentedControl } from '@/ui/components/ui/segmented-control';
import { TOAST_HOLDS, Toast } from '@/ui/components/toast';
import { useAreas } from '@/ui/data/use-areas';
import { useCaptureNote } from '@/ui/data/use-capture-note';
import { useLog } from '@/ui/data/use-log';
import { formatDay } from '@/ui/format';
import { rowHeight } from '@/ui/tokens';

import { AttachmentPicker } from './attachment-picker';
import { editedStamp, noteRowText } from './notes';
import {
  useAttachmentLabel,
  useEnsureDailyNote,
  useNotes,
  usePeople,
  useToday,
} from './use-notes';

/**
 * Notes mode (`05-modules/notes.md`).
 *
 * Three scopes that are not three filters on one list: **Recent** is the last 14
 * days, **All** is filterable, and **Daily** is a list of Days — it holds the
 * note each Day's `day.note_created` names, so a capture attached to today is
 * not in it (ADR 0036).
 *
 * The row is `row-rich` **as a minimum** with its two-line preview intact: the
 * parts measure 82px before padding, so the row draws taller than its token
 * (ADR 0031, `05-modules/notes.md` §The note row).
 */

export type NotesModeProps = {
  readonly scope: NoteScope;
  readonly onScopeChange: (scope: NoteScope) => void;
};

const ATTACHMENTS: readonly { readonly kind?: AttachmentKind; readonly label: string }[] = [
  { label: 'Anywhere' },
  { kind: 'task', label: 'Task' },
  { kind: 'event', label: 'Event' },
  { kind: 'habit', label: 'Habit' },
  { kind: 'day', label: 'Day' },
  { kind: 'person', label: 'Person' },
  { kind: 'protocol', label: 'Protocol' },
];

const SCOPE_TITLES: Readonly<Record<NoteScope, string>> = {
  recent: 'Recent',
  all: 'All',
  daily: 'Daily',
};

export function NotesMode({ scope, onScopeChange }: NotesModeProps) {
  const [attachment, setAttachment] = useState<AttachmentKind | undefined>(undefined);
  const [areaId, setAreaId] = useState('');
  const [personId, setPersonId] = useState('');
  const [query, setQuery] = useState('');

  const capture = useCaptureReveal();
  const noteCapture = useCaptureNote();
  const { append } = useLog();
  /** The note whose "attach" sheet is open, or `null`. */
  const [moving, setMoving] = useState<NoteListRow | null>(null);
  const [moveToast, setMoveToast] = useState<{
    readonly message: string;
    readonly undo: () => Promise<void>;
  } | null>(null);

  const today = useToday();
  useEnsureDailyNote(today);

  const { rows, canWrite } = useNotes(scope, {
    ...(attachment === undefined ? {} : { attachment }),
    ...(areaId === '' ? {} : { area_id: areaId }),
    ...(personId === '' ? {} : { person_id: personId }),
  });
  const label = useAttachmentLabel();
  const { areas } = useAreas();
  const people = usePeople();

  /**
   * The row's attach door. `gesture-vocabulary.md` gives the Note list swipe ↑
   * for attach; the keyboard equivalent (`A`) is the path that exists, because a
   * vertical drag on a row is how a phone scrolls this list and taking it away
   * would cost more than the gesture is worth. The row's own element carries the
   * key, so it works wherever focus already is.
   */
  const move = useCallback(
    async (note: NoteListRow['note'], to: AttachmentTarget) => {
      const from = note.attached_to;
      setMoving(null);
      await append({
        type: 'note.reattached',
        actor: { type: 'user' },
        payload: { note_id: note.id, from, to },
      });
      setMoveToast({
        message: 'Attached. Undo?',
        undo: async () => {
          await append({
            type: 'note.reattached',
            actor: { type: 'user' },
            payload: { note_id: note.id, from: to, to: from },
          });
        },
      });
    },
    [append],
  );

  const needle = query.trim().toLowerCase();
  const shown = useMemo(
    () =>
      needle === ''
        ? rows
        : rows.filter((row) => {
            const text = noteRowText(row.note);
            return (
              text.title.toLowerCase().includes(needle) ||
              text.preview.toLowerCase().includes(needle) ||
              label(row.note.attached_to).toLowerCase().includes(needle)
            );
          }),
    [label, needle, rows],
  );

  return (
    <Screen width="wide">
      <ModeHeader
        title="Notes"
        subtitle={formatDay(today)}
        trailing={
          <>
            <Button asChild variant="secondary" size="sm">
              <Link to="/notes/new" aria-label="New note">
                +
              </Link>
            </Button>
            <ThemeToggle />
          </>
        }
        center={
          <div className="flex flex-col gap-space-3">
            <SegmentedControl
              aria-label="Scope"
              value={scope}
              onValueChange={onScopeChange}
              options={[
                { value: 'recent', label: 'Recent' },
                { value: 'all', label: 'All' },
                { value: 'daily', label: 'Daily' },
              ]}
            />
            <Input
              type="search"
              aria-label="Filter notes"
              placeholder="Filter notes"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
        }
      />

      {capture.open ? (
        <CaptureField
          label="Capture a note"
          disabled={!noteCapture.canWrite}
          onSubmit={(text) => {
            void noteCapture.capture(text);
          }}
          onDismiss={capture.dismiss}
          focusKey={capture.focusKey}
        />
      ) : null}

      <div className="flex flex-col gap-space-4" {...capture.pullProps}>
        {scope === 'all' ? (
          <div className="flex flex-col gap-space-3">
            <div role="group" aria-label="Attachment" className="flex flex-wrap gap-space-1">
              {ATTACHMENTS.map((option) => {
                const active = attachment === option.kind;
                return (
                  <button
                    key={option.label}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setAttachment(option.kind)}
                    className={`min-h-control-sm rounded-md border px-space-3 text-type-footnote ${FOCUS_RING} ${
                      active
                        ? 'border-accent-default bg-accent-subtle text-accent-text'
                        : 'border-border-default text-text-secondary'
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap gap-space-3">
              <label className="flex min-w-0 flex-1 items-center gap-space-2 text-type-footnote text-text-secondary">
                Area
                <select
                  value={areaId}
                  onChange={(event) => setAreaId(event.target.value)}
                  className={`h-control-md min-w-0 flex-1 rounded-md border border-border-default bg-bg-sunken px-space-3 text-type-body text-text-primary ${FOCUS_RING}`}
                >
                  <option value="">Any</option>
                  {areas.map((area) => (
                    <option key={area.id} value={area.id}>
                      {area.name}
                    </option>
                  ))}
                </select>
              </label>

              {people.length === 0 ? null : (
                <label className="flex min-w-0 flex-1 items-center gap-space-2 text-type-footnote text-text-secondary">
                  Person
                  <select
                    value={personId}
                    onChange={(event) => setPersonId(event.target.value)}
                    className={`h-control-md min-w-0 flex-1 rounded-md border border-border-default bg-bg-sunken px-space-3 text-type-body text-text-primary ${FOCUS_RING}`}
                  >
                    <option value="">Anyone</option>
                    {people.map((person) => (
                      <option key={person.id} value={person.id}>
                        {person.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
          </div>
        ) : null}

        <div className="flex flex-col gap-space-3">
          <SectionHeader
            index="01"
            title={SCOPE_TITLES[scope]}
            aside={
              <span className="font-mono text-type-caption tabular-nums text-text-secondary">
                {shown.length} {shown.length === 1 ? 'note' : 'notes'}
              </span>
            }
          />
          {shown.length === 0 ? (
            <EmptyState scope={scope} canWrite={canWrite} />
          ) : (
            <ul className="flex flex-col">
              {shown.map((row) => (
                <NoteRowItem
                  key={row.note.id}
                  row={row}
                  chip={label(row.note.attached_to)}
                  now={Date.now()}
                  onAttach={() => setMoving(row)}
                />
              ))}
            </ul>
          )}
        </div>
      </div>

      <AttachmentPicker
        open={moving !== null}
        onOpenChange={(open) => {
          if (!open) {
            setMoving(null);
          }
        }}
        {...(moving === null ? {} : { current: moving.note.attached_to })}
        onPick={(target) => {
          if (moving !== null) {
            void move(moving.note, target);
          }
        }}
      />

      {moveToast === null ? null : (
        <Toast
          message={moveToast.message}
          holdMs={TOAST_HOLDS.undo}
          onDismiss={() => setMoveToast(null)}
          actionLabel="Undo"
          onAction={() => {
            void (async () => {
              await moveToast.undo();
              setMoveToast(null);
            })();
          }}
        />
      )}

      {moveToast === null && noteCapture.captured ? (
        <Toast
          message="Captured to Inbox"
          holdMs={TOAST_HOLDS.confirm}
          onDismiss={noteCapture.dismissCaptured}
        />
      ) : null}
    </Screen>
  );
}

function NoteRowItem({
  row,
  chip,
  now,
  onAttach,
}: {
  readonly row: NoteListRow;
  readonly chip: string;
  readonly now: number;
  readonly onAttach: () => void;
}) {
  const text = noteRowText(row.note);

  return (
    <li
      onKeyDown={(event) => {
        if (event.metaKey || event.ctrlKey || event.altKey) {
          return;
        }
        if (event.key.toLowerCase() !== 'a') {
          return;
        }
        event.preventDefault();
        onAttach();
      }}
      className="border-b border-border-subtle last:border-b-0"
    >
      <Link
        to="/notes/$noteId"
        params={{ noteId: row.note.id }}
        style={{ minHeight: rowHeight['row-rich'] }}
        className={`flex flex-col gap-space-1 px-space-2 py-space-3 transition-colors hover:bg-surface-1 ${FOCUS_RING}`}
      >
        <div className="flex items-baseline gap-space-3">
          <span className="min-w-0 flex-1 text-type-title-3 text-text-primary">{text.title}</span>
          <span className="shrink-0 text-type-footnote text-text-secondary">→ {chip}</span>
        </div>
        {text.preview === '' ? null : (
          <span className="line-clamp-2 text-type-callout text-text-secondary">{text.preview}</span>
        )}
        <span className="text-type-footnote text-text-secondary">
          {editedStamp(row.note.edited_at, now)}
          {row.day === undefined ? '' : ` · ${formatDay(row.day)}`}
        </span>
      </Link>
    </li>
  );
}

/**
 * The three empty states (`05-modules/notes.md` §Empty states). Daily has none:
 * a Daily Note exists for every Day, so the scope cannot be empty. If it ever
 * draws one, the bug is in the designation, not in this component.
 */
function EmptyState({ scope, canWrite }: { readonly scope: NoteScope; readonly canWrite: boolean }) {
  if (scope === 'daily') {
    return (
      <EmptyStatePanel
        headline="Today's note is on its way."
        detail="Every Day gets one, and it is the day's own note rather than everything written on it."
      />
    );
  }

  const recent = scope === 'recent';
  return (
    <EmptyStatePanel
      headline={recent ? 'Nothing written lately.' : 'Nothing written.'}
      detail={
        recent
          ? 'The last 14 days of notes, newest first.'
          : 'A note attaches to a task, a person, a day, or a protocol.'
      }
      {...(canWrite
        ? {
            action: (
              <Button asChild variant="primary">
                <Link to="/notes/new">New note</Link>
              </Button>
            ),
          }
        : {})}
    />
  );
}
