# ADR 0036 — The Daily Scope Reads the Day's Own Entry, Not the Attachment

- **Status:** Accepted
- **Date:** 2026-12-08
- **Deciders:** [founder]

## Context

`05-modules/notes.md` promises three scopes, and the third is the one that
promises a count: **Daily — only Daily Notes, one per day.** The promise cannot
be kept by filtering on the attachment, because two different entries produce a
Note whose attachment is a Day:

- `note.created` followed by `day.note_created` — the rollover pair, which is how
  the Daily Note exists (`ui/modes/calendar/use-day-open.ts`,
  `02-architecture/day-as-unit.md`). The first writes the body and the Day
  attachment; the second says *this note is the Day's note*.
- `note.created` on its own with `attached_to: { type: 'day', id }` — written by
  capture, which attaches **every** unparsed capture to today's Day
  (`06-flows/capture.md`).

So a scope that filtered on "attachment is a Day" would show a dozen notes after
one morning's captures, under a heading that says one per day. The doc said so
itself, and named the fix — filter on **which event** puts the note there — but
no decision recorded it, and no projection made it expressible. The doc also
observed the vocabulary problem it leaves behind: "the Daily Note" and "a note
attached to a Day" are used interchangeably in prose and would need two names in
the UI.

## Decision

**The `daily` scope is a list of Days, not a list of notes.** It reads
`day.note_created` — the day domain's own entry — and shows, for each Day that
has one, the note that entry names. A later `day.note_created` for the same Day
wins, so "one per day" holds even if the log ever holds two.

**Membership is by designation, not by creation.** The writer already appends
`note.created` (which writes the body and the Day attachment) and then
`day.note_created` (which says *this is the Day's note*), so the entry that
creates the note and the entry that makes it the Daily Note are different
entries. The scope keys on the second one, because that is the one that means
"the Daily Note" — a `note.created` attached to a Day that no
`day.note_created` names is a day-attached note, and capture writes those all
day long.

**Nothing is added to the log.** `day.note_created { note_id, day }` already
carries both facts the scope needs; the fold keeps a `day → note_id` map and the
scope reads it. `note.created` keeps its payload and `schema_version` does not
increment.

**The two things get two names, used consistently from here on:**

- **The Daily Note** — the note a Day's `day.note_created` names, one per Day,
  the only thing the Daily scope shows.
- **A day-attached note** — any note whose attachment is a Day that no
  `day.note_created` names: a capture, a review, a retrospective. It appears in
  **Recent** and **All**, and never in **Daily**.

**The row chip does not distinguish them.** Both read "→ Today" or "→ Tue, Sep
22", because the chip names where the note lives and both live on the same Day.
What distinguishes them is scope membership, which is a fact about the Day's own
entry, not about the note's attachment — and the Daily scope's own subtitle says
what it holds. Teaching the difference with a second chip label would be
teaching it with a word the user has to learn to read one list correctly.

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
- **A `day.note_created` names a note that `note.created` wrote, in a separate
  entry.** Two entries instead of one means a replica could in principle see the
  pointer without the note; the projections treat a dangling `note_id` as absent
  rather than as an empty note, and the writer appends them in order.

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
- **Merge the pair into one entry so "created" and "designated" are the same
  fact.** Rejected: it moves the note's fields into the day domain and changes
  what `note.created` means for every other attachment, to save one line in a
  fold.
- **Mark the Daily Note with a flag on the note payload.** Rejected: a flag has to
  be written by whoever creates the note, so a writer that forgets it silently
  produces a second Daily Note — the exact failure the filter exists to prevent.
  `day.note_created` is written by exactly one writer, the rollover.
