# ADR 0040 — A Habit Can Count Reps Toward a Target

- **Status:** Accepted
- **Date:** 2026-12-09
- **Deciders:** [founder]

## Context

A habit is a check: one logged state per due day. That is the wrong shape for
habits whose point is repetition — eight cups of water, brushing teeth twice,
five sets of a stretch. The only place to put "8" today is `minimum_viable`, a
free-text display string, which is why a "Drink water" row could read
`Daily · Health · 8 cups of water` and still count a single tap as the whole day.

The module needs a number the user sets, a way to record each act, live progress,
and a completion that happens when the number is met — without turning the habit
into a task list or changing what compliance means for the habits that are
already binary.

## Decision

**A habit may carry a target, and a counted habit is checked by a stepper.**

1. **The target is `{ count, unit? }` on `habit.created`.** `count` is how many
   reps complete one scheduled day; `unit` is the noun for one rep (`cups`), and
   its absence reads as "times". It sits beside `minimum_viable`, not inside it:
   the minimum stays the free-text floor, the target is the number the day is
   measured against. A blank target keeps the habit binary, so every existing
   entry folds exactly as before.

2. **The counter is per occurrence.** It resets on every day the cadence
   schedules. A daily habit counts 8 each day; a Mon/Wed/Fri habit counts 8 on
   each of those days; an every-3-days habit counts 8 on each occurrence. The
   target is not a weekly quota, because the cadence already names the days —
   a per-cycle target would make two different things define "the period".

3. **Two additive log entries, not a version on the check.**
   `habit.rep_logged` and `habit.rep_removed` each carry `{ habit_id, day }`. The
   fold accumulates the day's count, and the count decides the state. Adding a
   count to `habit.checked` was rejected because the check is idempotent per day
   and its undo is the same control; a count would need its own undo and would
   break the direct-toggle reading of the existing three entries.

4. **`partial` is a sixth compliance state.** A day with some reps is neither
   done nor missed: the user acted, but the goal is not met. It is counted
   separately in `habit_compliance`, drawn as `success-subtle` with a **dashed**
   `success-default` ring — a shape, because minimum already owns that ground —
   and it breaks a streak like a missed day, except today, which is still in
   progress. The denominator stays scheduled days, so `18/28` continues to mean
   "eighteen days the goal was met".

5. **The stepper replaces the checkbox in all three habit homes** — the Habits
   Today scope, the daily obligations card, and the Calendar's Day view. `+`
   logs a rep, `−` removes one, and both stop at their ends (never over the
   target, never below zero). The progress text is a live region, so a rep is
   announced without a toast. A binary habit keeps its checkbox and ADR 0038's
   three affordances unchanged; a counted habit has no checkbox and therefore no
   minimum long-press. Skip stays on the row swipe.

6. **Reps extend ADR 0010's direct-toggle set.** They are reversed by the
   neighbouring button, which is on screen, so no undo toast is involved. ADR
   0010 says adding to the closed set requires an ADR; this is it.

## Consequences

**Positive.**

- A counted habit's completion is a fact about the day's count, not a claim the
  user makes by tapping once. Eight taps and eight cups are the same record.
- Every surface that checks a habit reads the same events, so the mode, the card,
  and the Day view cannot disagree about the count.
- Nothing about the existing five-state chart, streak, or denominator had to be
  redefined for binary habits.
- A mis-tap costs one `−`, and a skipped day's first rep replaces the skip.

**Negative.**

- The chart gains a sixth state, and every exhaustive switch over
  `ComplianceState` has to handle it.
- A 7/8 day breaks a streak. That is the honest reading of "the goal is the
  measure", but it is stricter than skip's neutrality, and a user may expect a
  near-miss to carry the run.
- The row is wider: two 44px buttons plus the count sit where one checkbox did,
  which squeezes long names at 390px.
- A target cannot be changed after creation, because no habit has an edit screen
  yet. The same is already true of cadence and minimum. *(Superseded by
  ADR 0041: Edit habit changes the target, and a change re-reads logged days.)*

**Neutral.**

- The event count moves from 84 to 86; the registry test and `event-log.md` move
  with it.
- `minimum_viable` remains a string and remains optional on a counted habit. It
  is displayed, not measured.
- No schema-version bump: the new payload field is optional and the two entries
  are additive.

## Alternatives considered

- **A per-cadence-cycle target** (8 across the week, or across an N-day block).
  Rejected: `weekly` already names specific days, so "the period" would have to
  be invented, and the chart's cell would stop being a day. The user's own
  examples are per-day.
- **`habit.checked` with a `count` field.** Rejected: it makes the check
  non-idempotent, gives the checkbox two meanings depending on the habit, and
  needs a second reversal path inside a type ADR 0010 treats as a toggle.
- **Count partial days as missed.** Rejected: it is false. A 7/8 day is not a
  zero, and the module's stated position is that counts are honest.
- **Reuse `done_minimum` for partial.** Rejected: minimum means "the floor was
  hit", and on a counted habit no floor has been defined. Two different meanings
  in one token is the ambiguity this codebase's state sets exist to avoid.
- **Tap the circle to add one, long-press to remove one.** Rejected: a hidden
  decrement, and a long-press that means something different from the checkbox's
  long-press in the same row. Two visible buttons are the cheaper explanation,
  and they are keyboard-reachable without inventing a binding.
