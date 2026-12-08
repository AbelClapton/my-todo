# ADR 0036 — The Daily Scope Reads the Event That Created the Note

- **Status:** Accepted
- **Date:** 2026-12-08
- **Deciders:** [founder]

## Context

`05-modules/notes.md` promises three scopes, and the third is the one that
promises a count: **Daily — only Daily Notes, one per day.** The promise cannot
be kept by filtering on the attachment, because two different entries create a
Note whose attachment is a Day:

- `day.note_created` — the rollover entry, one per Day by construction
  (`02-architecture/day-as-unit.md`).
- `note.created` with `attached_to: { type: 'day', id }` — written by capture,
  which attaches **every** unparsed capture to today's Day
  (`06-flows/capture.md`), and by the notes mode when the user picks a day.

So a scope that filtered on "attachment is a Day" would show a dozen notes after
one morning's captures, under a heading that says one per day. The doc said so
itself, and named the fix — filter on **which event created the note** — but no
decision recorded it, and the projection had no field that made it expressible.
The doc also observed the vocabulary problem it leaves behind: "the Daily Note"
and "a note attached to a Day" are used interchangeably in prose and would need
two names in the UI.

## Decision

**The `daily` scope reads only notes created by `day.note_created` (and its
legacy string `daily_note.created`).** `note.created` is never in it, whatever
its attachment.

**The two things get two names, used consistently from here on:**

- **The Daily Note** — created by `day.note_created` at rollover, one per Day,
  the only thing the Daily scope shows.
- **A day-attached note** — any note whose attachment is a Day but whose creating
  entry is something else: a capture, a review, a retrospective. It appears in
  **Recent** and **All**, and never in **Daily**.

**The projection carries the fact rather than inferring it.** `note_list`'s notes
gain `created_by`, the entry type that created them. Nothing is added to the log:
the type is already there on every entry, and reading it is a fold, not a schema
change. `note.created` keeps its payload and `schema_version` does not increment.

**The row chip does not distinguish them.** Both read "→ Today" or "→ Tue, Sep
22", because the chip names where the note lives and both live on the same Day.
What distinguishes them is scope membership, which is a fact about the note's
origin, not about its attachment — and the Daily scope's own subtitle says what
it holds. Teaching the difference with a second chip label would be teaching it
with a word the user has to learn to read one list correctly.

## Consequences

**Positive.**

- "One per day" becomes true by construction rather than by convention, and it
  survives capture attaching everything to today.
- The Daily scope is never empty for a reason that can be checked in the log: a
  `day.note_created` exists for every Day.
- `note_list` now exists as a named projection with a scope parameter, which the
  Notes mode needed regardless — the list had been described as a view with no
  projection behind it.

**Negative.**

- A user who writes a capture and then looks for it in Daily will not find it.
  That is the intended behaviour, and the empty state's copy is the place it is
  explained — but it is a place where a promise ("the day's notes") reads
  narrower than a user's expectation ("everything on my day").
- `created_by` is a projection field with no log field behind it, so a replica
  replaying from a snapshot rather than from entry zero must be able to name the
  creating entry. Every snapshot format in the plan keeps the entry, so this is a
  constraint on snapshots rather than a new risk.

**Neutral.**

- Recent and All are unchanged: they read every note, including the Daily Note.
- The Daily Note remains editable like any other note, so it is in Recent for the
  14 days after it is last edited.

## Alternatives considered

- **Filter on the attachment and accept that Daily is "notes on a Day".** Rejected:
  it makes the scope's own name false, and the count in the heading — the one
  place the app states a number it cannot compute — would disagree with the list
  below it.
- **Keep capture out of the Day by attaching unparsed notes to nothing.** Rejected:
  a note without a parent is not a thing this app has (`05-modules/notes.md`), and
  capture's whole promise is that it requires no decision
  (`06-flows/capture.md`).
- **Give day-attached notes a second attachable type, `Capture`, so the filter
  reads the type.** Rejected: it adds an atom to the object model to express a
  distinction the log already records, and edge 11's target set is closed at six.
- **Mark the Daily Note with a flag on the note payload.** Rejected: a flag has to
  be written by whoever creates the note, so a writer that forgets it silently
  produces a second Daily Note — the exact failure the filter exists to prevent.
  The entry type cannot be forgotten, because it is how the note was created.
