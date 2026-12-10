# ADR 0041 — A Habit's Fields Can Be Edited

- **Status:** Accepted
- **Date:** 2026-12-09
- **Deciders:** [founder]

## Context

`habit.created` fixes every field of a habit, and nothing could change them. The
only correction was to create another habit, which is not a correction: the log
keeps the old one, its history stays, and the row's typo is permanent. The docs
already assume editing exists — `05-modules/habits.md` §Habit and protocol
describes changing a protocol habit's cadence, and ADR 0040's consequence list
named "no edit screen yet" as the reason a target was fixed at creation.

The event list has had `habit.renamed`, `habit.cadence_changed` and
`habit.minimum_changed` since the log was designed, but nothing wrote them, and
two editable things had no event at all: the target and the Area.

## Decision

**One Edit habit screen, reached from the habit detail, writing one event per
field that changed.**

1. **The form is shared with New habit.** `habit-form.tsx` renders name, cadence,
   target, minimum and Area; the two screens differ only in their heading, submit
   label, and what the save writes. The edit screen opens on the habit's current
   values.

2. **A save appends only the fields that changed**, and nothing at all when
   nothing did. A rename does not restate the cadence in a second entry. Each
   field has its own event:

   | Change | Event |
   |---|---|
   | Name | `habit.renamed` |
   | Cadence | `habit.cadence_changed` |
   | Target added, changed, or cleared | `habit.target_changed` (new) |
   | Minimum set or cleared | `habit.minimum_changed` |
   | Area | `habit.reassigned_area` (new) |

3. **Clearing is absence.** `habit.minimum_changed` loses its required
   `minimum_viable` and `habit.target_changed` carries an optional `target`: a
   payload without the field clears it. The fold rebuilds the atom without the key
   rather than spreading `undefined`, because `exactOptionalPropertyTypes` — and
   the metadata line — treat the two as different states.

4. **A target change re-reads the logged days.** Reps are untouched; each day's
   state is recomputed from its count against the new target. Lowering a target
   can turn a past partial day into a completed one. The alternative — keeping
   states computed under the old target — leaves the row showing `7/6` and the
   chart calling the same day partial, and there is no per-day target snapshot in
   the log to make "the target at the time" true anyway. The reps are the record;
   the target is the current definition.

5. **No toast on save.** Saving a form is not a toggle, and the precedent is Edit
   event (`edit-event-screen.tsx`): the user is returned to the detail with the
   new values, and the reversal is another edit, not a five-second window. This
   is the same reasoning the app already uses for every save-a-form surface.

6. **The detail screen gains the Edit action**, next to Back to habits.

## Consequences

**Positive.**

- A typo, a changed target, or a habit in the wrong Area is fixable without
  abandoning its compliance history.
- The log gains two event types rather than one opaque snapshot, so a rename and
  a cadence change remain separately readable and separately reversible.
- New habit and Edit habit cannot drift: they are one component.

**Negative.**

- Lowering a target retroactively changes what past days mean. That is visible
  and intended, but a user who edits a target casually will see old days change
  colour.
- The edit moves the Area but not the protocol link; protocols are not built, so
  the form has no field for it yet.
- There is no undo toast; a mistaken save is corrected by editing again.

**Neutral.**

- The event count moves from 84 to 86.
- A cadence's weekly `days` compare as a set, so a reordering is not an edit.
- `habit.reassigned_area` mirrors `task.reassigned_area`; no projection rule
  changes beyond patching `area_id`.

## Alternatives considered

- **One `habit.updated` snapshot event.** Rejected: it is a form snapshot, not a
  fact about what happened, and it makes a rename and a cadence change
  indistinguishable in the log. The log already has per-field events for the
  fields that existed.
- **Archive and recreate.** Rejected: it abandons the habit's compliance history
  and leaves the typo in the log forever, which is the problem the edit exists to
  solve.
- **Keep day states computed under the old target.** Rejected: the stepper would
  show a count over its own target while the chart called the day incomplete.
- **An undo toast carrying the previous values.** Rejected: it needs a
  compensation entry per changed field and gives the user five seconds to undo a
  multi-field save, while re-editing is the affordance already on screen and
  already used by the event form.
- **Restrict an edit to habits with no compliance history.** Rejected: the most
  likely edit is a target that was wrong from the start, and history is exactly
  what should survive it.
