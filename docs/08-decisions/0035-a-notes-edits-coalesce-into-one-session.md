# ADR 0035 — A Note's Edits Coalesce Into One Session

- **Status:** Accepted
- **Date:** 2026-12-08
- **Deciders:** [founder]

## Context

`05-modules/notes.md` specifies the note editor's save behaviour as *"autosaves
on blur and every 5 seconds while typing (`note.edited`). No save button."*
Three things in the doc set make that cadence undecided rather than specified:

- **`note.edited` carries the whole body.** `02-architecture/event-log.md` defines
  it as `{ note_id, body, title? }` — not a diff — and the log is append-only
  (ADR 0001). So ten minutes of writing is **120** entries holding the entire
  document, and an hour is **720**.
- **Nothing states a coalescing rule.** `foldLog` has a compensation filter and
  nothing else that would drop an entry from a projection, so every tick would be
  read.
- **`04-ai/retrieval-layer.md` never says when a note is re-embedded**, so a
  5-second tick either re-embeds twelve times a minute or the index is silently
  stale.

The editor is also the app's only surface whose write rate is set by a timer, and
the body is the only content the user writes by hand. That is what makes the
missing rule visible: §Reattaching gives the *attachment* an undo toast while the
body autosaves unattended with no reversal at all.

## Decision

**An editing session is the unit of both the write and the reversal.**

1. **`note.edited` gains `session: string`** — an id minted when the editor opens.
   It is additive and optional; an entry written before this ADR has no session
   and is treated as a session of its own, so no `schema_version` bump is
   required and no replay obligation arises.

2. **The editor writes only dirty text, at four boundaries**: on blur of the title
   or the body, on the editor closing (back, navigation, mode switch), on the app
   being backgrounded, and — while the editor stays open — at most **once per 60
   seconds of typing**, which bounds what a crash can lose. There is no timer that
   writes unchanged text, which is what made the 5-second tick cost 720 entries an
   hour: most ticks carried nothing.

3. **Within a session, all but the last `note.edited` are shadowed.** The note's
   body is the last entry in the log, and an entry sharing its `session` with a
   later one is not read by any projection. This is a **read** rule, not a write
   rule: the earlier entries stay in the log, replicate, and remain the record of
   what was typed. What they are not is 120 competing bodies in the projection.

4. **The session is the reversing affordance.** Invariant 1 admits exactly two
   mechanisms, and ADR 0010's toggle is the one shaped like this: a reversing
   affordance that stays reachable. The note editor's overflow menu carries
   **Undo edits**, which re-states the previous session's final body as an ordinary
   `note.edited` in a new session. It is available while the session's editor is
   open — the reachability condition ADR 0010 names — and it is not a toast,
   because no discrete act happened to attach one to. ADR 0033 set the precedent:
   a batch of writes with no single act behind it is undone as one unit.

5. **The index re-embeds a note once per session, at its end.** The 60-second
   checkpoint does not re-embed; blur and close do. Typing therefore never
   triggers an embedding run, and the index cannot be stale by more than the open
   session.

`note.created` keeps its payload. A note created by capture and never edited has
one entry and no session, which is correct: there was no editing session.

## Consequences

**Positive.**

- The write rate falls from a timer to a fraction of a session: one entry for the
  common typo fix, two for an edit-then-close, and at most 60 per hour of
  continuous typing instead of 720.
- The body gains the reversal it lacked, through the mechanism the invariant
  already names, without a toast per tick.
- The retrieval layer gains the trigger it was missing, and it is a session
  boundary rather than a keystroke.

**Negative.**

- A session that is open but idle holds text that is not yet in the log, so a
  hard crash can lose up to 60 seconds of typing. The alternative — a write per
  keystroke — is the volume this ADR exists to remove.
- "Shadowed" is a second read rule in the fold, beside compensation. It is
  cheap, but a projection that forgets it will show a stale body rather than
  fail loudly.
- Undoing a closed session is no longer offered in the UI. The previous body is
  still in the log and reachable by export or by the AI's context builder; it is
  simply not a button.

**Neutral.**

- Sync is unaffected: shadowed entries replicate like any other, and a replica
  that folds them applies the same rule. Sessions are device-local ids and carry
  no meaning across devices.
- The undo is one-directional, as the ritual batch's is: `assertCompensable`
  refuses to compensate a compensation, so undoing an undo is a new edit.

## Alternatives considered

- **Keep the 5-second tick.** Rejected: it is a timer choosing the app's write
  rate on the one surface where the user produces the data, and it costs 720
  whole-document entries an hour to protect at most five seconds.
- **Log diffs instead of bodies.** Rejected: `note.edited` is a whole-body event
  in the log's own definition, diffs need conflict handling on merge that the
  sync engine does not have, and replaying a thousand diffs to render one note is
  worse than shadowing a hundred bodies.
- **Debounce only — write after N seconds of no keystrokes.** Rejected: a user
  who types continuously for ten minutes would have nothing in the log, and the
  crash bound becomes "the whole session".
- **Add a save button.** Rejected: it moves the decision capture already removed
  back onto the user, and a note that loses text because the app closed is a
  failure the button does not prevent.
- **Give the body an undo toast on every autosave.** Rejected: a toast every
  sixty seconds is the app interrupting the user to report that typing worked.
