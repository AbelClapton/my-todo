# ADR 0037 — A New Note Starts on Today's Day

- **Status:** Accepted
- **Date:** 2026-12-08
- **Deciders:** [founder]

## Context

Two docs answered "where does a new note go?" differently, and each said the other
was wrong.

- `05-modules/notes.md` opened its **New note** action on an attachment target
  picker, "because a note without a parent is not a thing this app has".
- `06-flows/capture.md` creates a note with `note.created` "attached to today's
  Day by default" and closes with "**Does not require the user to pick
  anything.**"

Capture is the one with evidence behind it: the app already has a default parent
for a note — today's Day — and every capture uses it. So the sentence that
justified the picker ("a note without a parent is not a thing this app has") is
true, and it argues the *opposite* of what it was used for: if a note must have a
parent, and the app has a default, then writing one needs no decision. The picker
was the only place in the app where the user was asked to supply something the app
already knows.

The doc named both repairs in §Empty states: either capture gains a picker, or the
picker offers **Today** pre-selected and keeps "Pick something else…" for the
minority case.

## Decision

**A new note is created on today's Day and the editor opens immediately.** The
picker stays, as the editor's attachment chip, not as a gate in front of it.

The flow, in full:

1. **New note** opens the editor. The attachment chip reads **→ Today** before
   the first keystroke.
2. The first save writes `note.created` with `attached_to: { type: 'day', id:
   today }`. The note exists from that moment, attached, like every other note.
3. Tapping the chip opens the target picker — the same picker "Move to…" opens
   from the overflow menu — and choosing a different target logs
   `note.reattached`, because the note already exists and the log says what
   happened rather than what was intended.

**Capture does not gain a picker.** It already defaults to today's Day, which is
now the answer everywhere.

**Nothing is created until the first save**, so opening the editor and backing out
writes nothing. The first save is the editor's ordinary session write (ADR 0035),
which is why a new note cannot exist as an unattached draft in the log: there is
no entry that could express one.

## Consequences

**Positive.**

- Writing a note needs no decision, which is the promise capture already made and
  the notes mode now keeps.
- One affordance for attachment, used in three places (new note, editor, move),
  so the picker is learnt once.
- The log is honest about a moved note: it has a `note.created` on the Day and a
  `note.reattached` to wherever it went. Nothing has to be rewritten.

**Negative.**

- A user who opens the editor to write something about a task pays one reattach
  entry if they set the target, and one extra tap to get there. Capture's
  zero-decision path is preserved at the cost of a slightly longer path for the
  deliberate one.
- The chip shows a parent the user may not have chosen. It is true (the note is on
  today's Day), and the chip is the thing that changes it, so the display is an
  invitation rather than a claim about intent.

**Neutral.**

- The Daily scope is unaffected: a note created this way is a day-attached note,
  not the Daily Note (ADR 0036).
- Notes created from a task, event, habit, protocol or person detail keep their
  own entry point: the target is that entity, and no Day is involved.

## Alternatives considered

- **Keep the picker as a gate and add one to capture.** Rejected: it puts a
  decision in front of the app's fastest path, and capture's under-two-seconds
  promise is measured from gesture to input field.
- **Create the note immediately on opening the editor.** Rejected: an empty note
  per abandoned open, and the empty state's "Nothing written lately" would count
  notes nobody wrote.
- **Delay `note.created` until a target is chosen, and let the chip choose the
  parent.** Rejected: it gives the chip two meanings (a pending target before the
  first save, a reattach after it) and makes the editor's first save conditional
  on a picker nobody has to open.
- **Default the parent to the entity the user came from** — the task detail they
  were looking at. Rejected as a general rule: the mode is not a context, so
  "where I was" is unavailable when the editor opens from the Notes mode, which is
  the case this ADR is about. The per-entity entry points already do this.
