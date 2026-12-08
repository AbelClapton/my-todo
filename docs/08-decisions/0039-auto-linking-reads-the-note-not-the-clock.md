# ADR 0039 — Auto-linking Reads the Note, Not the Clock

- **Status:** Accepted
- **Date:** 2026-12-08
- **Deciders:** [founder]

## Context

`05-modules/notes.md` §Auto-linking gave a free-text person mention two
conditions: the name appears in Title Case exactly as it does in the People
list, **and** the Person has appeared in a task, event, or note within the last
90 days. The doc then argued against its own second condition:

- It makes **rendering a function of today's date**. Identical bytes link a name
  on day 20 since last contact and do not on day 111, with no signal to the
  reader. That is the freshness invariant ("never shown a value that silently
  changed") applied to the module whose entire content is the value.
- No projection can reproduce it from the log alone, because "today" is an
  input the log does not contain.
- Its real use is *choosing which Person* when two share a name — a case the
  section never mentions.

The doc's own conclusion was that condition 1 should decide candidacy, position
should decide not-a-name, and recency should tiebreak. But a tiebreak needs
somewhere to record the choice, and auto-linking is explicitly **visual only —
not a canonical edge, not in the graph**. A picker whose answer is not logged
would make the same text render differently on two launches, which is the same
defect in a smaller box.

## Decision

**Auto-linking is a pure function of the note's body and the People list.** It
reads no clock and needs no log entry.

A title-cased token renders as a link when all three hold:

1. It equals a Person's name **exactly as the People list stores it** (Title
   Case).
2. **Exactly one** Person has that name.
3. It is **not the first word of the note or of a sentence.**

Otherwise it renders as plain text. There is no fourth condition and no
tiebreak: **recency is removed from auto-linking entirely.**

**Condition 3 is what replaces the case condition 1 could not catch.** "Mark the
checkbox as done" is Title Case, and so is every imperative that happens to start
with a name-shaped word ("Will the report be ready?"). English sentence-initial
position is dominated by imperatives and by common words, and the app does not
parse grammar to tell them apart. So it declines to link there, which makes the
doc's own two examples come out right: "Ask Mark about the pricing page" links,
"Mark the checkbox as done" does not.

**Condition 2 is why there is no disambiguation.** Two People named Sarah means
no link for either, deterministically. Recency's real home is **resurfacing**,
where it already is: the `people` nudge surface fires when a relationship has
gone quiet (`03-experience/attention-budget.md`), and People is a Phase-4
module (`09-roadmap/build-order.md`). Deciding *which* Sarah to bring up is a
nudge's job, made once, at a moment the user is being asked to act; deciding
which Sarah a sentence refers to is a rendering job, made every time the note is
drawn.

`auto_linking.enabled` remains the only setting. It is a display feature
(`05-modules/notes.md`), so nothing about it is logged and nothing about it
syncs.

## Consequences

**Positive.**

- A note renders the same on every device, on every day, from the body and the
  People list alone — the freshness invariant holds for the one module whose
  content is the text being rendered.
- No new log type and no new projection field: candidacy and ambiguity are both
  readable from `note_list` plus the People list.
- The rule is testable as a pure function, with dates as an explicit
  non-input.

**Negative.**

- **A sentence-initial mention does not link.** "Sarah said she'd send the deck"
  renders plain. It is the price of never linking an imperative, and it is paid
  every time a note starts by naming someone.
- **A shared name never links.** Two colleagues called Sarah means neither is
  linked by text, and the only way to the right person is the People module.
- Removing the 90-day condition means a note can link a person the user has not
  touched in a year. The link goes to their page and their page is honest about
  when they were last seen, so the cost is a slightly stale suggestion rather
  than a false claim.

**Neutral.**

- The visual treatment is unchanged: a link is a tappable name in the body, and
  external links still open in the system browser.
- The section's examples are the acceptance test; two of them already encoded
  this rule and one of them (the 20-days-since version) is rewritten to the
  sentence-position reason.

## Alternatives considered

- **Keep the 90-day gate as a render condition.** Rejected: it makes drawing a
  note a function of the wall clock, and no projection can replay it.
- **Keep the 90-day gate as a tiebreak between same-named People.** Rejected: the
  link is visual only, so the tiebreak has nowhere to be recorded, and an
  unrecorded choice that changes with time is the render gate again with a
  smaller blast radius.
- **Add `note.linked_person` so a disambiguated mention is a fact.** Rejected:
  it turns a display feature into a canonical edge and needs an object-model
  change for a tap that changes no data. If person mentions are ever wanted in
  the graph, that is an ADR about extraction, not about rendering.
- **Defer auto-linking to Phase 4 with the People module.** Rejected as
  unnecessary once the rule reads no clock: the M2 checkpoint is satisfied by
  the rule itself, and deferring it would leave the Markdown surface half
  specified for two phases.
- **Link every Title Case match and accept the imperative false positive.**
  Rejected: a link that goes to a person because a sentence began with "Mark" is
  the kind of small wrongness that teaches users to distrust every link.
