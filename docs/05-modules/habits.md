# Habits

## Purpose

This doc defines the Habits module: the surface where recurring
behaviors are checked, tracked, and reviewed. It exists because
habits are the atomic unit of the protocol system
(`05-modules/protocols.md`) and the daily obligation that keeps the
app's data alive (Invariant 3).

The Habits mode is not a streak game. It tracks compliance —
"18 of 28 days" — and treats skips as data, not failures.

## Invariants

- Every habit has a cadence. Every cadence resolves to specific
  days (`02-architecture/object-model.md`).
- Every habit may have a minimum-viable version. The minimum is
  not a lesser check; it counts as compliance on bad days.
- A habit may have a **target**: a number of reps that completes
  one scheduled day. The counter resets on every due day, and the
  day is done only when the reps meet it. Reps below it are
  `partial`, a state of their own (ADR 0040).
- Compliance is the canonical measure. Streaks are a display
  variant.
- Skipping is not failing. A skip is an intentional log entry,
  not a missed day.
- A habit that is part of a protocol in `baseline` or `active`
  status cannot have its cadence or minimum changed (Rule 3,
  `04-ai/constitution.md`).
- Daily obligations (habits due today) surface once per day in the
  daily obligations card, and do not consume attention budget
  (Invariant 3).

## Specification

### Scopes

- **Today.** Habits due today, with checkboxes.
- **All.** All active habits, grouped by Area.
- **History.** Per-habit history: compliance over time, with a
  window selector (7 days, 30 days, 90 days, custom).

### Empty states

The form is `03-experience/states.md`; the action repairs the cause
(`05-modules/tasks.md`).

| Scope, empty | Headline | Detail line | Action |
|---|---|---|---|
| **Today** | Nothing due today. | Habits appear here on the days their cadence falls on. | Add a habit |
| **All** | Nothing tracked. | Every habit gets a version you can do on a bad day. | Add a habit |
| **History** | Nothing to show. | This fills in as you check the habit off. | Add a habit |

The action is the same in all three because the cause is the same:
there are no habits yet. Once habits exist, no scope can be empty except
**History** on a habit created today, which is the only case where the
detail line is doing real work rather than pointing at the action.

### Cadence model

A cadence is one of:

- `{ type: 'daily' }` — every day.
- `{ type: 'weekly', days: Weekday[] }` — specific weekdays.
- `{ type: 'interval', every: N, unit: 'day' | 'week' }` — every
  N days or weeks.

Cadence determines `scheduled_days_for(habit, window)`
(`02-architecture/projections.md`).

### The habit row

    [checkbox] Habit name                  [compliance]
               Cadence · area · target

- **Checkbox.** Tap checks full. Long-press checks Minimum. The
  three states are one affordance each — tap, long-press, and swipe
  left for skip (ADR 0038). **A counted habit replaces the checkbox
  with a stepper** — `[−] 3/8 [+]` — because one tap is now one rep
  and the target, not a version, decides completion (ADR 0040).
- **Title.** Tap opens detail.
- **Compliance.** Shown as "18/28" or "64%". The default is
  counts, not percent, because counts are honest. The denominator
  is `scheduled_days_for(habit, window)` — the days the cadence
  actually scheduled, capped at the window and beginning on the
  habit's creation date. It is not calendar days: a habit created
  ten days ago cannot read "18/28", and a habit that runs on
  Mondays has **four** due days in twenty-eight, not twenty-eight.
  The chart's axis, the streak's count, and this denominator are
  the same quantity, and `18/28` is only ever drawn for a daily
  habit older than 28 days.
- **Minimum indicator.** If a habit has a minimum and the user
  checked minimum today, the checkbox shows a subtle underline.

Row height is `row-default` (56px).

**The row and the chart disagree about the minimum.** The row draws
it as the same filled checkbox with a 1px underline; the chart draws
it as a different colour with its own ring. §Minimum-viable says the
two versions are equal ("both are 'done'"), which the row's 1px mark
does not say and the chart's separate colour contradicts. Both
surfaces cannot be right, and the row is the one the invariant's
language describes.

### Surfaces

Habits due today have **three** presentations across the app, and
this doc only owns the first:

| Surface | Owned by | Affordances |
|---|---|---|
| Habits mode · Today scope | this doc | full · minimum · skip |
| The daily obligations card | `03-experience/attention-budget.md` | full · minimum |
| Calendar · Day view, part 4 | `05-modules/calendar.md` | full · minimum |

The card and the Day view are both a compact row of habit
checkboxes and both omit Skip, which is now a consequence rather than
an omission: neither has a row swipe to put it on (ADR 0038). The card
is called *"the only thing the app requires the user to interact with
daily"* while the Day view draws the same rows permanently; whether
these are one component rendered three times or three implementations
is still not stated.

**Today view.** Checkboxes for habits due today.

**Habit detail.** Name, cadence, minimum-viable, target (if any),
Area, parent protocol (if any), compliance chart, and history. An
**Edit habit** action opens the form prefilled with these fields.

**Compliance chart.** A small horizontal strip of the last 28 days
with each day colored by token: full (`success-default`), minimum
(`success-subtle` with a 1px `success-default` ring), partial
(`success-subtle` with a **dashed** `success-default` ring), repair
(`surface-1` with a 1px `accent-default` ring), skip (`surface-3`),
and missed (`border-strong`). Repairs
are visually distinct from full checks because they are not full
compliance — they are logged to keep a streak alive, and the chart
records this honestly. A partial day shares minimum's ground, so it
is told apart by a **shape** — a dashed ring — rather than a second
colour that the palette does not have room for.

**Two of those five states cannot be told apart by colour.**
Measured against the live tokens in warm light:

| Pair | Contrast | Floor that applies |
|---|---|---|
| skip (`surface-3`) vs missed (`border-strong`) | 1.19:1 | 3:1, non-text UI |
| minimum ring (`success-default`) vs repair ring (`accent-default`) | 1.7:1 (33° of hue) | 3:1, non-text UI |
| the check glyph inside a skipped box | 2.6:1 | 3:1, non-text UI |
| the check glyph inside a full box | 3.3:1 | 3:1, non-text UI |

Skip and missed are 1.19:1 apart — a four-hundredths margin over the
1.15:1 floor for a `*-subtle` ground, and 1.8 short of the floor for
a non-text UI state. The module's load-bearing invariant is
***"Skipping is not failing"***, so this is the one distinction the
chart cannot leave to colour. **At least one of skip/missed must be
carried by shape, not by token.** The same is true of the two rings:
minimum and repair are the closest pair in the palette, which is the
distance the palette lab measured when it was choosing the accent.

The strip is also the wrong axis for anything but a daily habit. A
habit that runs on Mondays is due on 4 of 28 days and one on a
fortnightly interval on 2, so 24 and 26 of their cells respectively
record days the habit **could not** have been done. Colour the due
days only, or the chart is mostly noise that reads as failure.

**Check interaction.** Tapping the checkbox:

1. Fires the Completion haptic.
2. Fills the checkbox (150ms).
3. Logs `habit.checked` with `version: 'full'`.
4. No undo toast. The checkbox is the reversing affordance and the
   row stays visible for the session, so `habit.*` is one of the
   three log types that use the direct-toggle mechanism
   (`08-decisions/0010-undo-exemptions.md`). Tapping again logs
   `habit.unchecked`.

Long-press the checkbox to check Minimum. There is no menu on the
checkbox; the row's long-press opens the AI menu (ADR 0038).



### Minimum-viable

Every habit can define a minimum. The minimum is the floor, not a
lesser check. Examples:

- Full: "Read 30 minutes." Minimum: "Read 1 page."
- Full: "Meditate 10 minutes." Minimum: "Meditate 1 minute."
- Full: "Run 5k." Minimum: "Walk to the mailbox."

When checked at minimum, the habit still counts for compliance. The
chart distinguishes full (`success-default`) from minimum
(`success-subtle`), but
both are "done."

The minimum is what makes a habit survivable. A missed day is a
failure; a floor hit is a win.

### Counted habits

Some habits are the same action several times on a due day: eight
cups of water, two rounds of brushing. They carry a **target** — a
count and an optional unit — and a stepper instead of a checkbox
(ADR 0040).

- **The counter resets on every day the cadence schedules.** A target
  is per occurrence, not per week: a Mon/Wed/Fri habit counts its
  eight on each of those days, and an every-3-days habit counts them
  on each occurrence. The target is not a weekly quota.
- **One tap is one rep.** `+` logs `habit.rep_logged` for the day;
  `−` logs `habit.rep_removed`. There is no undo toast: the two
  buttons reverse each other and stay on screen, the same
  direct-toggle rule the checkbox follows (ADR 0010, extended by
  ADR 0040).
- **The day is done at the target.** Reaching it makes the day
  `done_full`, and the count stops there; reps below it make the day
  `partial`.
- **`partial` is its own state.** It is not a miss — the user did
  something — and it is not compliance. The chart draws it as
  `success-subtle` with a **dashed** `success-default` ring, the
  shape that keeps it apart from minimum's solid ring. Compliance
  counts it separately and the denominator stays scheduled days, so
  a `3/4` row still means four days, three of which met the goal.
- **A partial day breaks a streak.** It is incomplete like a missed
  day; today's partial day is still in progress and does not.
- **Skip stays available.** The row's left swipe logs
  `habit.skipped`, the day shows a dash beside `0/8`, and the first
  rep replaces the skip.
- **The target can be changed from Edit habit.** A change re-reads
  every logged day against the new target — the reps themselves are
  untouched — and clearing the target returns the habit to a plain
  check (ADR 0041).

The row reads:

    [−] 3/8 [+]   Drink water            16/28
                  Daily · Health · 8 cups

`8 cups` is the target's unit; with no unit the metadata reads
`8 times`. `16/28` is the compliance count — days the goal was met —
not the reps.

A counted habit has no minimum gesture: the long-press that records
Minimum on a checkbox does not exist on a stepper, and the form's
`Minimum (optional)` text stays a separate, display-only floor.

### Skipping

Skips are intentional. The user is saying "not today, on purpose."

- **Swipe the row left.** The Habit list is the only home with a
  skip, because it is the only one with a row swipe.
- Logs `habit.skipped`.
- Shown in the chart as `surface-3` with a **dash** — a shape, not
  the disabled grey and not red (ADR 0038).
- Does not break the streak (streaks count scheduled days, and
  skips are excluded).
- Reversed by tapping the checkbox: `habit.checked` at full, which is
  in ADR 0010's closed set, so no toast is needed
  (`08-decisions/0010-undo-exemptions.md`).

**Skip has one entrance and no confirmation.** The checkbox's
long-press mini-menu is retired (ADR 0038): tap is full, long-press is
minimum, swipe left is skip. The swipe commits immediately because a
skip is not destructive and its reversal is the same control, still on
screen — an accidental skip costs one tap.

A skip is different from a missed day. Missed days are derived (no
entry on a scheduled day); skips are logged.

### Streaks

Streaks exist as a display variant, not a primary metric.

- Current streak: consecutive scheduled days with a full,
  minimum, or repair entry, excluding skips. A `partial` day does
  not count and breaks the run — unless it is today, which is still
  in progress (ADR 0027, ADR 0040).
- Longest streak: all-time.
- The streak is shown in the habit detail, not on the row.

Milestones (every 30 days) fire the Success haptic once.

**Repair.** A broken streak (a scheduled day was missed, not
skipped) can be repaired once per month via the resurfacing flow
(`06-flows/resurfacing.md`). Repair logs `habit.checked` with
`version: 'repair'` for the missed day. Repairs count toward the
streak but are not full compliance and are shown distinctly in the
compliance chart.

### Habit creation

Two paths:

1. **Capture.** "Meditate every morning" → Tier 1 parses into a
   habit (see `04-ai/tier-1-parsing.md`).
2. **Manual.** From the Habits mode, tap `+`. Form: name, cadence,
   target (optional), minimum (optional), Area. A target makes the
   habit count reps; blank keeps it a plain check.

### Editing a habit

The habit detail's **Edit habit** action opens the same form, prefilled
with the habit's current values. Saving appends **only the fields that
changed**, one event each:

| Change | Event |
|---|---|
| Name | `habit.renamed` |
| Cadence | `habit.cadence_changed` |
| Target added, changed, or cleared | `habit.target_changed` |
| Minimum set or cleared | `habit.minimum_changed` |
| Area | `habit.reassigned_area` |

- **An untouched form writes nothing.** The screen compares values
  before appending, so a rename does not restate the cadence, and the
  log records facts rather than form snapshots.
- **Clearing is absence, not an empty string.** A cleared minimum or
  target is the payload's missing field, so the row's metadata line has
  nothing to print rather than a dangling separator.
- **A new target re-reads the logged days.** The reps are unchanged;
  their states are recomputed from their counts against the new target,
  so the row and the chart agree the moment the edit is saved (ADR
  0041). Lowering a target can therefore turn an old partial day into a
  completed one — the alternative is a chart that disagrees with its own
  target.
- **A protocol habit's cadence and minimum are not editable** while the
  protocol is in `baseline` or `active` (Rule 3); the action is
  disabled, not blocked with a dialog. Protocols are not built yet, so
  no habit reaches that state today.

### Habit and protocol

A habit may be standalone or part of a protocol.

- Standalone: user-created, no parent protocol.
- Protocol: created when a protocol is adopted. The habit's
  cadence, minimum, and metric are fixed by the protocol
  (`05-modules/protocols.md`).

Protocol habits appear in the Today view alongside standalone
habits, with a small protocol indicator.

**The indicator must name the phase.** `05-modules/protocols.md`
§Baseline says a protocol's habits are "visible in Today but not
scored" during the control period — and this doc owns every surface
that shows a score: the row's `18/28` and the detail's 28-day chart.
Neither has a state for an unscored day, so a habit in a protocol in
`baseline` renders a count and a chart that count the control period,
while the protocol says the number does not count.

The row's metadata line already reads `Cadence · area` and already
carries the protocol indicator, so the fix belongs there: the
indicator names `baseline`. That keeps the count (it is true), keeps
the chart's six states (they are about days, and a baseline day is a
day the habit happened), and adds no state to a strip whose cells are
**8.6–9.9px** wide.

### Archival

Habits can be archived. Archived habits:

- Stop appearing in Today and All.
- Remain in the log.
- Are findable in History.

The user can re-activate an archived habit at any time
(`habit.unarchived`, `02-architecture/event-log.md`).

## Examples

**Today view.**

    [ ] Meditate                10/14 this month
    [x] Walk                    18/22 this month
    [ ] Read (min)              14/22 this month
    [ ] Stretch                 6/14 this month   [Sleep protocol]

**Checking at minimum.**

    User long-presses "Read" checkbox.
    Checkbox fills with a subtle underline.
    Logs habit.checked with version: 'minimum'.

**Counting reps.**

    [−] 3/8 [+]   Drink water            4/7
                  Daily · Health · 8 cups

    User taps + three times.
    Logs habit.rep_logged three times; the day is partial, not missed.
    Fifth tap reaches 8/8: habit.rep_logged, then the day is done_full
    and the row's compliance reads 5/7.
    A mis-tap on − logs habit.rep_removed and returns the day to 7/8.

**Skipping.**

    User swipes "Meditate" left.
    Checkbox shows a dash on surface-3.
    Logs habit.skipped.

**Compliance history.**

    Habit: Meditate
    Cadence: daily
    Last 28 days: 22 full, 4 minimum, 0 repair, 1 skip, 1 missed
    Compliance: 26/28 (93%) — skips excluded from scheduled count
    Current streak: 12
    Longest streak: 34

**Compliance with a repair.**

    Habit: Meditate
    Cadence: daily
    Last 28 days: 20 full, 4 minimum, 2 repair, 1 skip, 1 missed
    Compliance: 26/28 (93%) — repairs count toward the streak
    but are not full compliance
    Current streak: 12
    Longest streak: 34

**An attempt to change a protocol habit's cadence.**

    Habit "Same wake time" is part of an active protocol.
    User opens the habit detail and taps "Change cadence."
    App shows: "This habit is part of an active protocol.
    Cadence can't change until the protocol completes."
    The action is disabled, not blocked with a dialog.

## What this doc must NOT do

- This doc does not define the Habit atom. It defines the module.
  The atom is in `02-architecture/object-model.md`.
- This doc does not define protocols. Habits reference protocols;
  protocols live in `05-modules/protocols.md`.
- This doc does not define tokens, gestures, or motion. It
  references them.
- This doc does not define the daily obligations card. It
  references it. The card lives in
  `03-experience/attention-budget.md`.
- This doc does not define streak computation. It defines what
  streaks mean. Computation is in
  `02-architecture/projections.md`.
- This doc does not define the AI's role in habits beyond Rule 3.
  Tier 2's "Why am I slipping?" is in
  `04-ai/tier-2-contextual.md`.