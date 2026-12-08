# Notes

## Purpose

This doc defines the Notes module: the surface where bodies of text
live. It exists because notes are the app's connective tissue — they
attach to tasks, events, habits, protocols, people, and days, and
they are what the AI reads when it needs narrative context.

Notes are the only module that exists in two places: as a home (a
list and editor) and as an attachment (something every other module
can have).

## Invariants

- Every note attaches to exactly one entity: a Task, Event, Habit,
  Protocol, Day, or Person (edge 11,
  `02-architecture/object-model.md`).
- A note cannot be unattached. It can be reattached
  (`note.reattached`).
- The Daily Note (`02-architecture/day-as-unit.md`) is a Note
  attached to a Day. It is created automatically, one per day.
- A Day may have additional Notes attached (reviews, retrospective
  entries). The Daily Note is the auto-created one; the model permits
  many Notes per Day (edge 11).
- Notes are markdown. No rich text, no embeds, no attachments
  (files are out of scope; see "What this doc must NOT do").
- **Notes do not contain images.** Attachment support is out of
  scope for v1.
- Notes are local-first by default (see
  `02-architecture/local-first.md` and ADR 0008).
- Note search is semantic
  (`04-ai/retrieval-layer.md`).

## Specification

### Scopes

- **Recent.** Notes edited in the last 14 days, newest first.
- **All.** All notes, filterable by attachment type, by Area, by
  Person.
- **Daily.** Only Daily Notes, one per day. Notes attached to a Day
  by other flows (reviews, retrospectives, captures) are **day-attached
  notes**: they appear under Recent and All, never here.

**Daily filters on the event that created the note, not on the
attachment** (ADR 0036). `note.created` and `day.note_created` both
produce a Note whose attachment is a Day, so attachment alone cannot
tell them apart — and `06-flows/capture.md` attaches every unparsed
capture to today's Day, which would put a dozen notes in a scope that
promises one. The scope reads `day.note_created` (and the legacy
`daily_note.created`) only, and `note_list` carries the creating entry
for it to read (`02-architecture/projections.md`).

### Empty states

The form is `03-experience/states.md`; the action repairs the cause
(`05-modules/tasks.md`).

| Scope, empty | Headline | Detail line | Action |
|---|---|---|---|
| **Recent** | Nothing written lately. | The last 14 days of notes, newest first. | New note |
| **All** | Nothing written. | A note attaches to a task, a person, a day, or a protocol. | New note |
| **Daily** | — | — | — |

**The Daily scope is never empty.** A Daily Note is created for every
Day at rollover (`day.note_created`,
`02-architecture/day-as-unit.md`), so the scope always holds at least
today's. This is the same reason the Calendar has no whole-view empty
state (`05-modules/calendar.md`).

The **New note** action opens the editor with **today's Day** as the
note's parent; the attachment chip is the picker for the minority case
(ADR 0037). It does not open a target picker in front of the editor,
because the app already has a default parent — capture uses it — and
writing a note does not require a decision
(`06-flows/capture.md`).

### The note row

    Title (or first line)                   [attachment chip]
    First two lines of body…
    Edited 2d ago

- **Title.** Optional. If empty, the first line of the body is
  used.
- **Preview.** Two lines, `type-callout`, `text-secondary`.
- **Attachment chip.** Shows where the note lives:
  "→ Buy standing desk" (task), "→ Sarah" (person), "→ Today"
  (day), "→ Sleep protocol" (protocol).

Row height declares `row-rich` (72px) as its **minimum**; the row draws
at its content height.

**The row is taller than its token, and that is now legal.** At the
token sizes in `03-experience/design-tokens.md` the three text parts are
24px (title, `type-title-3`) + 40px (preview, `type-callout` ×2) + 18px
(stamp, `type-footnote`) = **82px** before any row padding, and the drawn
row is about **111px**. A row's token became a minimum in ADR 0031, so
nothing has to give: the preview keeps both lines, because a note's first
two lines are the only thing that makes one row distinguishable from the
next. The cost is visible and accepted — a 700px phone shows about six
notes rather than nine.

**The header line can spend its width twice.** For a note attached to
a task, the chip is the task's title: the doc's own example is a row
titled "Plan Sarah's birthday" whose chip reads "→ Plan Sarah's
birthday". The chip names the **entity** it is attached to, not the
entity's title — "→ Sarah", not "→ Plan Sarah's birthday".

### Surfaces

**List.** Recent / All / Daily.

**Editor.** A markdown editor. Title field at top, body below.
No save button. It writes `note.edited` on blur, on close, and — while
it stays open — at most once per 60 seconds of typing, and never when
the text has not changed. Everything written in one open editor is one
**session**, and a session is written once as far as any projection is
concerned: later entries shadow earlier ones in the same session
(ADR 0035).

**The session is also the reversal.** The editor's overflow menu
carries **Undo edits**, which re-states the previous session's body and
is available while the editor is open. The body's reversal is therefore
the reachable-affordance mechanism Invariant 1 names for toggles, not a
toast: no discrete act happened, so there is nothing for a toast to
attach to (ADR 0035). The retrieval index re-embeds a note at the end
of its session, not per keystroke
(`04-ai/retrieval-layer.md`).

**Note detail (read-only mode).** For notes attached to other
entities, the attachment's detail shows the note preview. Tapping
opens the editor.

**This heading contradicts its own sentence** — a "read-only mode"
whose first behaviour is "tapping opens the editor" is a preview, not
a mode. The surface also makes the Note the app's most-rendered atom:
the doc's own count of the Daily Note's homes is wrong for the same
reason (see §The Daily Note).

**Generated notes need one rule, and there are two of them.**
`05-modules/review.md`'s weekly review and `05-modules/protocols.md`'s
protocol report are both Notes written by the app, and both are required
to cite their sources — the review by Invariant 4, the report by
`04-ai/research-and-protocols.md`'s report structure. Both citations live
in the note body, and the note body is editable, so the requirement is
currently enforced by nothing.

The rule, stated once here and applied by both:

> A **generated** note's Sources block is part of the artefact, not the
> body. The user may edit it — the note is theirs — and `note.edited`
> records the change. What the block may not contain is a **relative**
> freshness claim ("calendar as of 2 hours ago"), because a relative
> claim inside a stored document is wrong by exactly the time since it
> was written. Record the snapshot moment, and say what was true then.

**Search.** Semantic search across notes, accessible via the
command palette or a search field in the Notes mode.

### The Daily Note

One per day, created automatically at day rollover
(`02-architecture/day-as-unit.md`).

**The name is exact.** The Daily Note is the note created by
`day.note_created`. Any other note whose attachment is a Day is a
day-attached note and is not "the Daily Note" (ADR 0036).

- Title defaults to the date: "Tue, Sep 22."
- Body starts empty.
- The Daily Note is the AI's natural context anchor
  (`04-ai/retrieval-layer.md`).
- It is not a journal in the "diary" sense. It is a scratchpad and
  a log. The user may write anything or nothing.

The Daily Note appears in three places:

1. The Notes mode (Recent and Daily scopes).
2. The Calendar's Day view (as a preview card).
3. The shutdown flow (`06-flows/shutdown.md`).

**That is three surfaces across two homes, and the list has four
items.** Item 1 names two scopes, which are both the Notes mode — so
the cut is either "three surfaces" or "four places", and the count has
to pick one. The same shape of error appeared in the Calendar, where
three docs described three different features under one name.

### Attaching and reattaching

Notes are created with an attachment:

- From a task detail: "Add note" → new note attached to the task.
- From an event detail: same.
- From a habit detail: same.
- From a protocol detail: same.
- From a person detail: same.
- From the Notes mode: today's Day, with the attachment chip to change
  it (ADR 0037).

Reattaching: from the note editor's overflow menu, "Move to…"
opens a target picker — the same picker the chip opens. Logs
`note.reattached`.

### Markdown

Supported:

- Headings (`#`, `##`, `###`).
- Bold, italic, strikethrough.
- Lists (ordered, unordered).
- Links (`[text](url)`).
- Block quotes.
- Inline code and code blocks.
- Checkboxes (`- [ ]`, `- [x]`).

Not supported:

- Tables (rarely needed, expensive to render on mobile).
- Images (see "What this doc must NOT do").
- Embeds (no iframes, no rich previews).

Links render as tappable. External links open in the system
browser.

### Auto-linking

If the body contains a Person's name, the name renders as a
tappable link to that person. This is a *free-text mention*, not a
canonical edge (`02-architecture/object-model.md`). The link is
visual only; it does not appear in the graph.

To avoid false positives on common words that are also names (Will,
Grace, Mark, Rose, etc.), auto-linking requires **all three** of these
conditions:

1. The name appears in Title Case exactly as it does in the People
   list.
2. Exactly one Person has that name.
3. It is not the first word of the note or of a sentence.

If any condition fails, the name renders as plain text.

**The rule reads the note, not the clock** (ADR 0039). There is no
recency condition: identical bytes link the same name on every day and
on every device, which is the freshness invariant applied to the one
module whose content is the rendered value. Condition 3 is what handles
the generic-word error condition 1 cannot — "Mark the checkbox" is Title
Case, and so is every imperative that starts with a name — and condition
2 replaces disambiguation, because a visual-only link has nowhere to
record which Sarah was chosen. Recency's real home is resurfacing, where
the `people` surface already uses it (`03-experience/attention-budget.md`).

The cost is stated rather than hidden: a sentence-initial mention
("Sarah said she'd send the deck") and a shared name both render plain.

Auto-linking is a display feature. The user can disable it in
settings (`auto_linking.enabled`).

### Extraction

Notes support one AI action: "Extract tasks" (Tier 2,
`04-ai/tier-2-contextual.md`). It scans the note for actionable
items and proposes tasks. Proposed tasks are previewed and applied
with consent.

This is the only AI action that creates new entities from a note.

### Freshness

Notes are local. No freshness metadata is required, except for
notes that were generated by research or AI
(`04-ai/research-and-protocols.md`). Those carry `retrieved_at`
and `source` per row within the note body.

## Examples

**A note attached to a task.**

    Title: (empty)
    Body: "She mentioned wanting to try pottery. Look for
           beginner classes in the area."
    Attached to: Task "Plan Sarah's birthday"
    Chip: → Plan Sarah's birthday

**The Daily Note.**

    Title: Tue, Sep 22
    Body: "Felt sharp this morning. The contractor called — tile
           arrives Friday. Idea: try a standing desk."
    Attached to: Day 2026-09-22

**Auto-linking, correctly applied.**

    Body: "Ask Mark about the pricing page before Friday."
    Mark is in People and no one else is named Mark.
    "Mark" is mid-sentence, so it renders as a link.

**Auto-linking, correctly skipped.**

    Body: "Mark the checkbox as done, then archive."
    "Mark" is Title Case and Mark is in People, but it is the first
    word of the note.
    Renders as plain text.

**Auto-linking, skipped on a shared name.**

    Body: "Ask Sarah about the deck."
    Two People are named Sarah.
    Renders as plain text; neither Sarah is guessed.

**Extracting tasks.**

    User opens a note about a project.
    Long-press → "Extract tasks."
    Tier 2 returns:
      - "Email Sarah about pricing" (no date)
      - "Draft the spec" (no date)
      - "Review with Mark" (no date)
    User selects two, taps "Apply."
    Two tasks created, attached to the same Area as the note's
    parent (if any) or Inbox.

**Searching semantically.**

    User (in command palette): "what did I write about the
      kitchen renovation?"
    semantic_search({ query: "kitchen renovation" }) returns 4
    notes, 1 task, 2 events.
    Results shown with a one-line "why this matched" for each.

**Reattaching a note.**

    User opens a note attached to Task A.
    Overflow → "Move to…"
    Picks Task B.
    Logs note.reattached.
    Chip updates: → Task B.
    Undo toast appears.

## What this doc must NOT do

- This doc does not define the Note atom. It defines the module.
  The atom is in `02-architecture/object-model.md`.
- This doc does not define attachments or file uploads. Those are
  out of scope; a Note is a body of text. If files are added
  later, they require an ADR.
- This doc does not support images in note bodies. A future ADR
  could add them, but v1 does not.
- This doc does not define AI behavior beyond "Extract tasks." It
  references Tier 2.
- This doc does not define search internals. Search lives in
  `04-ai/retrieval-layer.md`.
- This doc does not define the Daily Note's role in the AI's
  context beyond a reference. Context assembly lives in
  `04-ai/retrieval-layer.md`.
- This doc does not define tokens, gestures, or motion. It
  references them.