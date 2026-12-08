# ADR 0038 — The Habit Row's Three Check States, One Affordance Each

- **Status:** Accepted
- **Date:** 2026-12-08
- **Deciders:** [founder]

## Context

A habit's checkbox has three states — full, minimum, skipped — and the docs gave
them four entrances, two of which collided.

- `05-modules/habits.md` gave the checkbox a **long-press mini-menu**: "Minimum"
  and "Skip", twice (§The habit row, §Skipping).
- `03-experience/gesture-vocabulary.md` gave the Habit list **swipe left = skip**,
  and its matrix gives every surface **one** long-press — the AI menu — without
  ever saying which *element* inside a row the long-press lands on.

So the habit row had two long-press menus competing for one gesture (the
checkbox's and the row's), and skip had two entrances that are not the same act: a
threshold crossing with no confirmation, and a deliberate menu choice on a
logged, intentional event. Both docs named the conflict as unresolved.

The Daily Obligations card and the Calendar's Day view carry the same checkbox
without a row swipe, so whatever the list decides has to work with no swipe at
all — which is what makes the mini-menu attractive and the reason it cannot
simply be deleted.

## Decision

**One affordance per state, told apart by the element the gesture starts on.**

| State | Affordance |
|---|---|
| Full | **Tap** the checkbox |
| Minimum | **Long-press** the checkbox |
| Skipped | **Swipe left** the row |

1. **Swipe left is skip.** The matrix is right and the mini-menu is retired: one
   gesture, one meaning, no menu with two entrances. The swipe commits without a
   confirmation sheet, because a skip is not destructive and the affordance that
   reverses it is the same control, still on screen — **the next tap logs
   `habit.checked` and reverses the skip**. That is ADR 0010's closed set, so no
   toast is required and none appears.

2. **Long-press on the checkbox checks Minimum, directly.** It is not a menu. This
   is the only non-gesture path to Minimum, and it is identical in all three homes
   (the mode, the card, the Day view), which is why the card and the Day view list
   "full · minimum" and nothing else: Minimum is a property of the control, skip
   is a property of a row you can swipe.

3. **Long-press anywhere else in the row opens the AI menu**, unchanged. The two
   long-presses coexist on the rule this doc set already uses for a shared
   direction — **a gesture is told apart by where it starts** (§Swipe down against
   pull down) — so the row has one menu and one action, not two menus.

4. **"Gray, not red" is replaced by a token and a shape.** A skipped day is
   `surface-3` with a **dash** glyph, which is what `habits.md`'s chart section
   already said; the sentence in §Skipping was describing the same colour in the
   app's disabled vocabulary. The chart's measured 1.19:1 between skip and missed
   is why the distinction cannot be colour in the first place.

The checkbox long-press does not open a menu, so a habit row has no menu that is
not the AI menu, and the gesture matrix needs no per-element footnote beyond the
start-point rule it already carries.

## Consequences

**Positive.**

- Every state has exactly one entrance, and every entrance is reversible by
  tapping the same control.
- The same three affordances work in all three homes without a variant: the card
  and the Day view simply have no swipe, so they have no skip, which is what their
  affordance lists already said.
- "Skipping is not failing" is now enforced by the drawing rule rather than by a
  sentence: skip is a shape, not a colour, and not the disabled vocabulary.

**Negative.**

- A long-press on a checkbox is not a menu, so a user who expects "more options"
  from a press-and-hold gets a state change instead. It is the cheapest possible
  one (a check at minimum, undone by a tap), and the alternative was a second
  menu in the same row.
- Skip is unavailable on the card and the Day view. That was already the case and
  is now explained rather than accidental: those surfaces have no row swipe.
- A swipe is an accelerator on an intentionally-logged event. Accepted because the
  reversal is on screen: an accidental skip costs one tap, not a lost record.

**Neutral.**

- `habit.skipped` keeps its payload and its `reason?` field, which nothing writes
  today; ADR 0010's toggle set is unchanged, since no new log type is added.
- The gesture matrix's Habit list row needs no edit: `check · skip · attach ·
  archive · AI menu` is exactly what this ADR implements.

## Alternatives considered

- **Keep the mini-menu and drop swipe-left from the matrix.** Rejected: it leaves
  the Habit list with a dead direction beside a task list that uses it, breaks the
  muscle memory the matrix exists to protect, and leaves Minimum unreachable on
  the card and the Day view unless the menu ships there too.
- **Keep both entrances and say they are the same act.** Rejected: they are not —
  one can be triggered by an accidental drag, the other cannot — and a doc that
  says so makes the skipped state's provenance unknowable.
- **Swipe left opens the mini-menu, so a swipe never commits.** Rejected: it makes
  swipe-left mean "open options" on habits and "complete" on tasks in the same
  direction, and it re-creates the menu the no-second-menu rule removes.
- **Put skip on swipe down and archive on the long-press.** Rejected: swipe down
  already means "take it out of this list" everywhere, and a skip does not leave
  the list — the habit is still due today.
