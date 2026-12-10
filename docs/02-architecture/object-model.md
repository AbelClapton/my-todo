# Object Model

## Purpose

This doc defines the four atoms (Event, Task, Note, Habit), the four
layers (Area, Goal, Protocol, Person), the Day, and the eleven
canonical edges between them. It exists because "you can link
anything to anything" is not a model — it is the absence of one, and
it produces a graph the AI cannot reason over.

This doc is the second spine. The event log (`02-architecture/event-log.md`)
records what happened. This doc records what *exists* and how things
relate.

## Invariants

- There are exactly four atoms and four layers. Nothing else has
  identity.
- There are exactly eleven canonical edge types. Any relationship
  outside this set is a free-text mention, not an edge.
- An entity's identity is its ULID. Names are not identities;
  renaming does not change identity.
- Every atom and every layer is derived from the log. This doc
  describes the *shape* of the derived state, not a storage schema.
- The graph is typed. The AI may not invent edge types.
- Adding an atom, a layer, or an edge type requires an ADR.

## Specification

### The four atoms

Atoms are the only things with identity. Everything else classifies,
groups, or links them.

**Event** — anything with a time. Field set:

    {
      id: ULID,
      title: string,
      start: ISO-8601 UTC,
      end?: ISO-8601 UTC,
      all_day: boolean,          // clock values not drawn; see ADR 0026
      day: DateString,           // derived from start in local tz
      source: 'in_app' | 'google_calendar' | 'apple_calendar' | ...,
      people: PersonId[],
      deleted: boolean
    }

**`all_day` is the one Event field that is not a time, and it changes how
the two time fields are read.** An all-day event still carries `start` at
its first local midnight, because `day` is derived from it; `all_day: true`
means the clock values are **not drawn**, and the event belongs in the
calendar's band rather than on its axis (ADR 0026). A genuine 24-hour timed
event is `all_day: false` and draws as the longest block of the day. That
distinction is the field's whole job — and it is what the mirror has to
preserve rather than flatten into `start`/`end`.

**Task** — anything with a completion state. Field set:

    {
      id: ULID,
      title: string,
      area_id: AreaId,           // required
      due?: DateString,
      defer?: DateString,
      priority: 'now' | 'next' | 'later',
      parent_task_id?: TaskId,
      scheduled_day?: DateString,
      scheduled_time?: TimeString,  // 'HH:mm' local; needs scheduled_day
      estimated_minutes?: number,   // minutes; a span, not a position
      people: PersonId[],
      state: 'open' | 'completed' | 'someday' | 'archived' | 'deleted',
      completed_at?: ISO-8601 UTC,
      completion_note?: string
    }

**Three temporal fields are days, and a fourth is a time of day.**
`05-modules/tasks.md` states the rule: *"`scheduled_day` — appears on this
day's calendar; `defer` — becomes visible on this day; `due` — must be done
by this day."* Three days, and `02-architecture/day-as-unit.md` is explicit
that a Day is a local-timezone `YYYY-MM-DD` and *"not a 24-hour window in
UTC."* Two fields disagreed with both, and nothing depended on it until
`disruption.md`'s reflow had to compare a `scheduled_day` against today.

`scheduled_time` is the fourth, and it is the only temporal field on any
atom that is a **time of day** rather than a Day or an instant: local
wall-clock, meaningful only alongside `scheduled_day`, and a **point rather
than a span** — there is no duration, because the calendar needs a position
and the reflow an ordering, and neither needs an extent (ADR 0025).

**One field on the Task is a span, and it is the estimate.**
`estimated_minutes` is minutes — how long the work takes — which is why it
is the one temporal field that appears in no scope, on no axis and in no
chip order: it dates nothing. It is deliberately not `scheduled_time` under
another name (ADR 0031).

**A scheduled day has two legal states, and both are common.**
`scheduled_day` **with** a `scheduled_time` is *placed*: it appears on the
Day view's axis at that hour. `scheduled_day` **without** one is *scheduled
but unplaced*: it belongs to the Day, appears in the Day view's band with
the day's other untimed content, and never on the axis. The second is what
every writer produces today — capture, the morning plan, shutdown,
disruption and the parser all supply a day and no time — so it is the
default case rather than an edge case.

**Note** — anything with a body. Field set:

    {
      id: ULID,
      title?: string,
      body: string,              // markdown
      attached_to: { type: 'task' | 'event' | 'habit' | 'protocol'
                          | 'day' | 'person', id: ULID },
      deleted: boolean
    }

**Habit** — anything with a recurrence and a compliance state.
Field set:

    {
      id: ULID,
      name: string,
      cadence: Cadence,          // see below
      minimum_viable?: string,   // display string for the floor
      target?: { count: number,  // reps that complete one scheduled day
                 unit?: string }, // the noun for one rep, e.g. 'cups'
      area_id: AreaId,
      protocol_id?: ProtocolId,  // set when part of a protocol
      state: 'active' | 'archived',
      compliance: ComplianceEntry[]  // derived from log
    }

    type Cadence =
      | { type: 'daily' }
      | { type: 'weekly', days: Weekday[] }
      | { type: 'interval', every: number, unit: 'day' | 'week' }

    type ComplianceEntry = {
      day: DateString,
      state: 'done_full' | 'done_minimum' | 'done_repair' | 'skipped' | 'missed'
    }

Note: `'missed'` is derived (a scheduled day with no entry), not
logged. Only `done_full`, `done_minimum`, `done_repair`, and
`skipped` are logged.

### The four layers

Layers classify atoms. They do not exist on their own; they are
filters and groupings.

**Two layers are a shape, and two are places.** An **Area** and a
**Person** are classifications: nothing is done to them, and a surface
that lists one is listing what was filed under it. A **Goal** and a
**Protocol** accumulate a history — protocols, reports, metric series —
and that history is what their screens are for. The distinction is not
in this file's field sets; it shows up as `03-experience/surfaces.md`
giving Goal a Screen and Area a Control, and it is why "layers are
filters" was true of the first two and false of the second two.

**Area** — a life domain. Field set:

    { id: ULID, name: string, state: 'active' | 'archived' }

Examples: Health, Work, Home, Learning — plus Inbox, created on first
launch. The five built-ins are identified by **id**; `name` is
user-editable, so three rules that depend on identity (Inbox cannot be
archived, the four seeds draw a glyph, onboarding offers the four) key
on the id. An Area has no glyph field: the four glyphs in
`03-experience/components.md` bind to these ids.

**Goal** — an outcome under an Area. Field set:

    { id: ULID, name: string, area_id: AreaId,
      state: 'active' | 'achieved' | 'abandoned' }

Examples: Improve sleep, Ship v1. `area_id` is set at creation and
**rewritable** (`goal.reassigned_area`, ADR 0022) — the Area files the
outcome, and re-filing does not change the outcome. A Goal's protocols
belong to the Goal, not the Area, so they move with it.

**Protocol** — a time-boxed experiment. Field set:

    {
      id: ULID,
      goal_id: GoalId,
      hypothesis: string,
      habit_specs: HabitSpec[],   // become Habits on adoption
      metric: MetricSpec,
      baseline_days: number,
      duration_days: number,
      status: 'proposed' | 'baseline' | 'active' | 'completed' | 'abandoned',
      started_at?: ISO-8601,
      baseline_ends_at?: ISO-8601,
      review_at?: ISO-8601,
      source: 'ai' | 'user',
      explanation: string
    }

    type MetricSpec = { name: string, scale: [number, number],
                        labels?: string[] }

**Person** — a human. Field set:

    { id: ULID, name: string,
      source: 'manual' | 'contacts',
      state: 'active' | 'archived' }

### The Day

The Day is the atomic product unit. Field set:

    {
      date: DateString,           // YYYY-MM-DD in user's local tz
      events: EventId[],          // derived
      tasks_scheduled: TaskId[],  // derived
      tasks_completed: TaskId[],  // derived
      habits_due: HabitId[],      // derived
      protocol_metrics_due: ProtocolId[],  // derived
      daily_note_id: NoteId,      // auto-created
      top_three: TaskId[]         // set by day.planned; source says who set it
    }

The Day is a projection (`02-architecture/projections.md`), not
logged state. Only `day.opened`, `day.planned`, `day.unplanned`,
`day.plan_skipped`, `day.closed`, `day.reopened`, and
`day.note_created` are logged; everything else is computed.

### The eleven canonical edges

    1.  Task → Area              (many-to-one, required; rewritable)
    2.  Task → Person            (many-to-many, optional)
    3.  Task → Day               (many-to-one, optional; scheduling)
    4.  Task → Task              (many-to-one, optional; parent)
    5.  Event → Person           (many-to-many, optional)
    6.  Event → Day              (many-to-one, required; derived from start)
    7.  Habit → Area             (many-to-one, required)
    8.  Habit → Protocol         (many-to-one, optional)
    9.  Protocol → Goal          (many-to-one, required)
    10. Goal → Area              (many-to-one, required; rewritable)
    11. Note → exactly one of {Task, Event, Habit, Protocol, Day, Person}
                                 (exactly one, required)

Edge 11 is polymorphic. A Note attaches to exactly one entity. It
cannot attach to two, and it cannot be unattached (though it can be
reattached, which logs `note.reattached`).

Note: an earlier draft of this doc claimed nine, then ten edges. The
correct count is eleven. The glossary (`01-foundation/glossary.md`)
is amended to match.

### Amendments and corrections

- 2026-09-22: edge count corrected from 9 → 10 → 11 as the model
  was written out. The glossary reflects the final count.
- 2026-09-22: `Event.source` added to distinguish in-app events from
  mirrored calendar events, because Invariant 4 (freshness) requires
  labeling mirrored data.

### What is not an entity

- **Nudges** — events in the log, not entities. They have no detail
  screen.
- **Research results** — Notes attached to Tasks. Not their own
  entity.
- **Protocol reports** — Notes attached to Protocols. Not their own
  entity.
- **Daily notes** — Notes attached to Days. Not their own entity.
- **Metric logs** — entries in the log, projected onto Protocols.
  Not their own entity.
- **Settings** — log entries (`system.settings_changed`), projected
  into a settings object. Not an entity.
- **Calendar mirror data** — Attributes on Events, not a separate
  entity. The `calendar.mirrored` log entry carries the raw payload
  for reconciliation, but the Event atom is the projection.

If a proposed feature needs a new entity, it must be an atom or a
layer, and it must fight for the slot via an ADR. There are no
"sub-entities."

## Examples

**A task with everything attached.**

    Task T1: "Plan Sarah's birthday"
      area: Home (A2)
      scheduled_day: 2026-11-01
      due: 2026-11-05T00:00:00Z
      defer: 2026-10-25T00:00:00Z
      priority: next
      people: [Sarah (P1), Mark (P2)]
      notes: [N1: "she mentioned wanting to try pottery"]
      parent: none
      state: open

Graph edges present: T1→A2, T1→P1, T1→P2, T1→Day(2026-11-01),
N1→T1.

**A protocol with its habits.**

    Protocol PR1: "Improve sleep"
      goal: Improve sleep (G1)
      hypothesis: "..."
      habits: [H1: "Same wake time", H2: "No screens after 10pm"]
      metric: { name: "Sleep quality", scale: [1, 5] }
      status: active
      baseline_days: 14, duration_days: 28

Graph edges present: PR1→G1, H1→PR1, H2→PR1, H1→Health(A1),
H2→Health(A1).

**A note attached to a day.**

    Note N2: "2026-09-22 — Tuesday"
      body: "Felt sharp this morning. The contractor called..."
      attached_to: { type: 'day', id: '2026-09-22' }

Edge present: N2→Day(2026-09-22).

**A relationship that is NOT an edge.**

    "Mentioned Sarah in a note about work."

If the note is attached to a Task and the body says "talk to Sarah,"
that is a free-text mention. It does not create a Note→Person edge.
The graph only contains what is explicitly linked.

## What this doc must NOT do

- This doc does not define event types. It defines the *atoms and
  layers* that events create and mutate. Events live in
  `02-architecture/event-log.md`.
- This doc does not define projections. It defines the *shape* of
  derived state. The computation lives in
  `02-architecture/projections.md`.
- This doc does not define UI. It defines data. Screens that present
  this data live in `03-experience/` and `05-modules/`.
- This doc does not define AI behavior. It defines the graph the AI
  reasons over. The AI's rules live in `04-ai/`.
- This doc does not define how entities are stored. It defines what
  they are. Storage is an implementation detail of the projection
  layer.