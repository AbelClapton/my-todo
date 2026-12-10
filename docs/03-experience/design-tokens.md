# Design Tokens

## Purpose

This doc defines the single source of visual truth: every spacing
value, type size, color, radius, elevation, icon size, control
height, row height, and touch target the app uses. No screen,
component, or AI-generated surface may reference a value outside
this file.

It exists because the "AI-generated UI feels off" problem is almost
never a single wrong screen. It is that screen A and screen B were
generated in different sessions with different implicit rules. Tokens
are the rules. They are enforced by a linter, not by hope.

## Invariants

- Every visual value in the app references a token. There are no
  arbitrary values in code, in CSS, or in AI-generated output.
- Tokens are semantic, not literal. The token is `space-4`, not
  `p-16px`. The token is `text-secondary`, not `#6B7280`.
- The token set is closed. Adding a token requires an ADR. Removing
  one requires migrating every reference.
- Tailwind is configured to expose only tokens. Arbitrary values
  (`p-[17px]`, `text-[15.5px]`) fail the linter.
- Tokens are defined once and consumed everywhere. The client, the
  shell apps, and email templates (if any) all read from the same
  source.
- Dark mode and light mode are the same token set with different
  values, not two token sets. **Both are specified below** — a mode whose
  values are left to the implementer is not a mode, it is a guess.
- **Two contrast floors, and they are measured, not assumed.**
  Meaningful text meets 4.5:1. Placeholder and disabled text meet 3:1 and
  are the only text allowed below 4.5. A `*-subtle` background meets
  **1.15:1** against the surface it sits on, or it is not a tint — it is
  the same colour.
- **The chosen palette is warm light with cool dark.** Light is paper
  (warm neutral); dark is ink (cool neutral). They are not a matched pair,
  and they do not need to be: one palette identity specifies both of its
  values.

## Specification

### Spacing

An 8-point grid with 4 and 2 as half-steps for tight layouts.
Every gap, padding, and margin uses a spacing token. Use `gap` for
spacing between children; avoid margins.

| Token | px | Used for |
|---|---|---|
| `space-0` | 0 | resets |
| `space-1` | 2 | hairline gaps, icon-to-label in dense chips |
| `space-2` | 4 | icon-to-label in buttons, tight vertical |
| `space-3` | 8 | default inline gap, list row internal |
| `space-4` | 12 | form field internal, chip padding |
| `space-5` | 16 | default padding, screen edge inset |
| `space-6` | 20 | card padding (compact) |
| `space-7` | 24 | card padding (default), section gap |
| `space-8` | 32 | section gap (large), screen top inset |
| `space-9` | 48 | major section separation |
| `space-10` | 64 | hero spacing, empty state |

**Screen edge inset** is always `space-5` (16px) horizontally.
**Section gap** is always `space-7` (24px) vertically.
**Card padding** is `space-7` (24px) by default, `space-6` (20px)
for dense cards.

### Type scale

Every text element uses one of these roles. No exceptions.

| Token | Size / Line | Weight | Tracking | Used for |
|---|---|---|---|---|
| `type-display` | 32 / 40 | 600 | -0.02em | Empty state headline, protocol report title |
| `type-title-1` | 24 / 32 | 600 | -0.01em | Screen title (mode header) |
| `type-title-2` | 20 / 28 | 600 | 0 | Section header, sheet title |
| `type-title-3` | 17 / 24 | 600 | 0 | Card title, list group header |
| `type-body` | 16 / 24 | 400 | 0 | Default body, list row title |
| `type-body-emphasis` | 16 / 24 | 500 | 0 | Selected row, active label |
| `type-callout` | 15 / 20 | 400 | 0 | List row secondary text |
| `type-subhead` | 14 / 20 | 500 | 0.01em | Field label, chip label |
| `type-footnote` | 13 / 18 | 400 | 0.01em | Metadata, timestamps, "as of" |
| `type-caption` | 12 / 16 | 400 | 0.02em | Badge text, tightest metadata |
| `type-mono` | 14 / 20 | 400 | 0 | IDs, code, monospaced values |

**Font family.** System stack: `-apple-system, BlinkMacSystemFont,
"Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`.
Mono: `ui-monospace, SFMono-Regular, "SF Mono", Menlo, monospace`.

**Numbers.** Use tabular figures for any column of numbers (dates,
times, durations, counts). `font-variant-numeric: tabular-nums`.

**Paragraph width.** Long-form text (notes, reports) caps at 68
characters. Beyond that, line length hurts readability.

### Color

Semantic names only. Every token below is specified for **both** modes.
Light is the paper palette; dark is the ink palette.

Light and dark are not a matched pair and are not expected to be. They were
chosen independently, from measurement: warm light fixes the stale
annotation's contrast, and cool dark separates its surface steps better than
warm dark does.

**Backgrounds**

| Token | Light | Dark | Used for |
|---|---|---|---|
| `bg-base` | #FFFDF9 | #09090B | App background |
| `bg-raised` | #FAF7F1 | #18181B | Raised surface (cards) |
| `bg-sunken` | #F4F1EA | #27272A | Sunken surface (input wells) |
| `bg-overlay` | rgba(0,0,0,0.4) | rgba(0,0,0,0.6) | Modal backdrop |

**Surfaces**

| Token | Light | Dark | Used for |
|---|---|---|---|
| `surface-1` | #FFFDF9 | #18181B | Default surface |
| `surface-2` | #F4F1EA | #27272A | Secondary surface (nested) |
| `surface-3` | #E8E3D9 | #3F3F46 | Tertiary surface (tracks, wells) |

**Borders**

| Token | Light | Dark | Used for |
|---|---|---|---|
| `border-subtle` | #F4F1EA | #27272A | Dividers between related items |
| `border-default` | #E8E3D9 | #3F3F46 | Card borders, input borders |
| `border-strong` | #D8D1C4 | #52525B | Emphasis borders, focus rings (outer) |
| `border-focus` | #1F1B16 | #FAFAFA | Focus ring (inner) |

**Text**

| Token | Light | Dark | Used for |
|---|---|---|---|
| `text-primary` | #1F1B16 | #FAFAFA | Default text |
| `text-secondary` | #57514A | #A1A1AA | Secondary text, list metadata |
| `text-muted` | #948C81 | #71717A | Placeholders, disabled labels |
| `text-inverse` | #FDFBF7 | #18181B | Text on a surface of the opposite mode |
| `text-disabled` | #D8D1C4 | #52525B | Disabled text |
| `on-fill` | #FFFFFF | #FFFFFF | Text on any saturated fill — accent, danger, success |

**`on-fill` replaces the old `accent-on`, and fixes a bug.** A destructive
button used `text-inverse` for its label, which is #FDFBF7 in light but
#18181B in dark — so a red button's text turned near-black in dark mode.
`text-inverse` means "text on a surface of the opposite mode"; it was never
the same token as "text on a coloured fill". One token now covers accent,
danger, and success fills, because white measures 5.47 / 6.47 / 4.99 against
them respectively and it is the same white in both modes.

**Accent — teal** (the app has one accent; everything else is neutral)

| Token | Light | Dark | Used for |
|---|---|---|---|
| `accent-default` | #0F766E | #0F766E | Primary action, active mode, priority dot |
| `accent-hover` | #115E59 | #14B8A6 | Hover state |
| `accent-active` | #134E4A | #115E59 | Pressed state |
| `accent-subtle` | #99F6E4 | #042F2E | Accent-tinted background |
| `accent-text` | #115E59 | #99F6E4 | Accent-colored text on subtle |

**The accent does not lighten in dark mode**, and its ramp starts one step
deeper than the hue's conventional value. Both come from measurement: white on
teal-600 is 3.35:1 and fails, so the ramp begins at teal-700; and blue-500 under
white text is 3.68:1, which is what a "lighten the accent for dark mode" edit
gets you. The accent serves three jobs — a filled control under white text, an
indicator on the ground, and the priority dot — and it cannot be optimised for
one without breaking the others. `#0F766E` is 5.47:1 under white and 3.64:1 on
the dark ground.

**Semantic states — the vivid family** (each has a subtle background and
a text color)

| Token | Light | Dark | Used for |
|---|---|---|---|
| `danger-default` | #DC2626 | #DC2626 | Destructive action |
| `danger-subtle` | #FECACA | #450A0A | Error surface |
| `danger-text` | #991B1B | #FCA5A5 | Error text |
| `success-default` | #16A34A | #22C55E | Compliance, completion, confirmation |
| `success-subtle` | #BBF7D0 | #052E16 | Success surface |
| `success-text` | #166534 | #86EFAC | Success text |
| `warning-default` | #D97706 | #F59E0B | Warning action |
| `warning-subtle` | #FDE68A | #451A03 | Warning surface |
| `warning-text` | #92400E | #FCD34D | Warning text |

One family is chosen for the whole app. It is not a user-facing setting and not
a theme: the semantics are tuned together, once, and then they are fixed.

**Red, green, and amber keep their meanings. What changes between modes is how
bright they can be, and that is physics rather than taste.**

On paper a light ground caps a hue's luminance. The brighter steps measure
**2.24:1** (green) and **2.11:1** (amber) against it, both under the 3:1 floor, so
light mode uses the 600 steps. Dark mode, on a near-black ground, can use the
brighter ones — 8.73:1 and 9.26:1. The same family, expressed as bright as each
ground permits.

**`danger-default` is `#DC2626` in both modes**, and not by preference: it is a
filled button, and white on `#EF4444` is 3.76:1. Any token used as a saturated
fill is capped by its white label.

**Green sits 33° from the teal accent, and that is now acceptable — but it was
not, before.** The priority dot and a completed checkbox were both small marks in
the same row, one accent and one green, and at 33° they read as one family. The
checkbox fill is now the accent, so green no longer appears in the row at all.
The residual risk is the capture flow, where a "parsed" chip (accent) and a
"confirmed" chip (success) can sit side by side.

**The subtle backgrounds are one step deeper than the values they replace**
(`#FDE68A` rather than `#FFFBEB` for warning, `#FECACA` rather than `#FEF2F2` for
danger). On paper that is required rather than decorative: the ground is already
light and already tinted, so a tint has to go a step deeper to clear the 1.15:1
floor and be visible at all. Against the old value the warning chip measured
**1.02:1** — which is to say it had no background on the page.

**Stale data annotation** (Invariant 4)

| Token | Light | Dark | Used for |
|---|---|---|---|
| `stale-bg` | #F4F1EA | #27272A | Background for "as of" labels |
| `stale-text` | #6E675E | #A1A1AA | Text for "as of" labels |

Stale labels are never red. Stale data is not an error; it is
labeled data.

**Glass — the chrome material** (ADR 0044)

| Token | Light | Dark | Used for |
|---|---|---|---|
| `glass-tint` | rgba(255,253,249,0.72) | rgba(20,20,24,0.68) | Dock, rail, scope track, capture field, empty state |
| `glass-tint-strong` | rgba(255,253,249,0.88) | rgba(18,18,21,0.84) | Sticky header, sheet, menus, tooltip |
| `glass-border` | rgba(31,27,22,0.10) | rgba(250,250,250,0.10) | The pane's edge on every glass surface |
| `glass-accent` | rgba(15,118,110,0.14) | rgba(45,212,191,0.16) | The active mode and scope pill |
| `glass-sheen` | rgba(255,255,255,0.85) | rgba(255,255,255,0.08) | The inset top edge in the glass elevations |
| `glass-shadow` | rgba(31,27,22,0.20) | rgba(0,0,0,0.60) | The soft ground shadow in the glass elevations |
| `glow-accent` | rgba(15,118,110,0.20) | rgba(20,184,166,0.18) | The ambient wash, accent lobes |
| `glow-warm` | rgba(217,119,6,0.16) | rgba(99,102,241,0.14) | The ambient wash, second lobe |

**Glass is chrome, not content.** The header, rail, dock, capture field, scope
control, empty state, sheet, menus and tooltip wear it. The toast wears its
**edge and shadow** but sits on an opaque `bg-raised` ground: a consequence
surface can land over a dark empty-state headline, and a translucent ground
makes its contrast depend on what is behind it. Rows do not wear glass at all: a
task row has no frame (ADR 0030), and the swipe surface needs an opaque moving
layer to hide its reveal. A translucent row would show the reveal's colour
through the title.

**The tint is a ground plus alpha, and the text colour does not change.** At
72–88% the pane resolves to within a few points of the mode's ground, so
`text-primary` and `text-secondary` keep their measured contrast. The sheen is
an inset in `elevation-glass`/`elevation-float`, not a second border.

**The ambient wash is what the glass refracts.** `bg-ambient` paints three
radial gradients over `bg-base` on a fixed layer behind the content; without it
a translucent surface has nothing to show but its own grey. It is a background
image token, not a new colour, and its two glow tokens are specified above.

**Contrast.** Meaningful text meets WCAG AA (4.5:1 — the app has no large text).
**Placeholder and disabled text meet 3:1, and are the only text allowed below
4.5:1.** The previous wording claimed every pairing met AA, which was untrue of
`text-muted` in either light palette: the claim was wrong, not the value. Both
floors, plus the 1.15:1 floor for subtle grounds, are enforced by axe in CI.

### Interaction states

Four states apply to every interactive element. They introduce no new
colour values — each names an existing token, so a dark-mode override
carries the state with it.

| State | Treatment | Token |
|---|---|---|
| Hover | Background shifts one step | `surface-2`; `accent-hover` on an accent control |
| Pressed | Background shifts two steps | `surface-3`; `accent-active` on an accent control |
| Focus | Two-part ring, no offset | `border-strong` (2px, outer) and `border-focus` (1px, inner) |
| Disabled | Background unchanged, text muted | `text-disabled`; `text-muted` for a placeholder |

**Focus is visible on the element, never only on its label.** It appears
on `:focus-visible`, so a mouse click draws no ring, and it appears in
`duration-instant` (`03-experience/motion-vocabulary.md`). Keyboard
navigation is required on every interactive surface
(`10-engineering/quality-standards.md`), and the ring is how a keyboard
user knows where they are.

Three borrowed treatments, so no component invents a value:

- **Waiting placeholder.** A `surface-2` block, `radius-md`, **static**,
  shown only past the 400ms delay in `03-experience/states.md`. It does
  not shimmer, pulse, or animate in (ADR 0019).
- **Tooltip.** Popover styling: `surface-1`, `border-default`,
  `elevation-2`, `text-primary`, `type-footnote`.
- **Backdrop.** `bg-overlay`, for sheets, the palette, and modals.

### Radius

| Token | px | Used for |
|---|---|---|
| `radius-none` | 0 | Tables, full-bleed |
| `radius-xs` | 2 | Tags, chips (dense) |
| `radius-sm` | 4 | Inputs (dense), badges |
| `radius-md` | 8 | Default: buttons, inputs, cards |
| `radius-lg` | 12 | Cards (large), sheets |
| `radius-xl` | 16 | Modals, large surfaces |
| `radius-full` | 9999 | Pills, avatars, FABs |

Default radius for interactive elements is `radius-md` (8px).

### Elevation

Seven levels (`elevation-0` through `elevation-4`, plus the two glass levels).
No custom shadows.

| Token | Shadow | Used for |
|---|---|---|
| `elevation-0` | none | Flat surfaces, borders do the work |
| `elevation-1` | 0 1px 2px rgba(0,0,0,0.05) | Raised cards |
| `elevation-2` | 0 4px 12px rgba(0,0,0,0.08) | Popovers, dropdowns, menus |
| `elevation-3` | 0 8px 24px rgba(0,0,0,0.12) | Modals, sheets |
| `elevation-4` | 0 12px 32px rgba(0,0,0,0.16) | Deep ground shadow; available, no surface claims it (ADR 0044 moved the toast to `elevation-float`) |
| `elevation-glass` | soft ground shadow + 1px inset `glass-sheen` | Glass cards, the empty state |
| `elevation-float` | larger ground shadow + 1px inset `glass-sheen` | Glass chrome that floats: dock, toast, menus |

The app defaults to `elevation-0` with borders. Elevation is used
only to signal layering, not decoration. The two glass levels are the
exception the material requires: a translucent pane needs a shadow to leave the
ground and an inset line to read as a lit edge (ADR 0044). Both are built from
`glass-shadow` and `glass-sheen`, so the light and dark panes share one recipe.

### Backdrop blur and saturation

Glass is the only consumer of these, so the scale is small and named for the
material.

| Token | Value | Used for |
|---|---|---|
| `blur-glass-sm` | 12px | Tooltip, small popovers |
| `blur-glass` | 20px | Header, dock, rail, capture field, scope track, sheet |
| `blur-glass-lg` | 32px | Available for a full-screen glass surface; no surface claims it yet |
| `saturate-glass` | 170% | Every glass surface, so the ambient wash does not grey out under blur |

Classes are `backdrop-blur-glass`, `backdrop-blur-glass-sm`,
`backdrop-blur-glass-lg` and `backdrop-saturate-glass`.

### Icon sizes

| Token | px | Used for |
|---|---|---|
| `icon-xs` | 12 | Inline with caption and footnote text — including a task row's metadata line |
| `icon-sm` | 16 | Inline with body text, chips |
| `icon-md` | 20 | Rail and dock items, icon-only buttons |
| `icon-lg` | 24 | Mode switcher, prominent actions |
| `icon-xl` | 32 | **Unused.** No surface claims it (`03-experience/states.md`) |

A task row carries no leading icon. Where a glyph appears in a row it is
inline in the metadata line, at `icon-xs`, beside the word it describes
(`05-modules/tasks.md`). In a button, `icon-sm` (16px) for text buttons and
`icon-md` (20px) for icon-only buttons.

The icon scale has five steps and the type scale has eleven, and the
mismatch is deliberate. A glyph is sized by **optical fit against the line
it sits in**, not by matching that line's font-size, so one icon size covers
a range of adjacent type roles: `icon-xs` (12) serves `type-caption` (12)
and `type-footnote` (13), and `icon-sm` (16) serves `type-subhead` (14) and
`type-body` (16). Reading the two scales as a 1:1 pairing would demand an
icon size per type role — nine more tokens whose renders nobody could tell
apart.

### Touch targets

| Token | px | Used for |
|---|---|---|
| `touch-min` | 44 | Minimum interactive area (all platforms) |
| `touch-comfortable` | 48 | Default for primary actions |

Every interactive element meets `touch-min` (44×44) even if its
visual size is smaller. Padding or a transparent hit area fills the
difference.

### Control heights

| Token | px | Used for |
|---|---|---|
| `control-xs` | 24 | Dense chips, tight tag rows |
| `control-sm` | 32 | Compact buttons, inline inputs |
| `control-md` | 40 | Default: buttons, inputs |
| `control-lg` | 48 | Primary CTA, capture field |

### Row heights

| Token | px | Used for |
|---|---|---|
| `row-compact` | 44 | Dense lists (settings, filters) |
| `row-default` | 56 | Default list row (task, event) |
| `row-rich` | 72 | List row with subtitle (task with due, person with context) |
| `row-hero` | 96 | Featured card (protocol card) |

**A row's token is its minimum height, not its height.** A row declares one
of these four and draws at it unless its content is taller, in which case the
content wins — a title that wraps to a second line, or a card whose chrome and
text exceed the token. No custom row heights: a row never chooses a height
outside the set, and the set is closed at four. The accepted task row is where
this becomes visible: **66px of content inside `row-rich` draws at 72px**, and
the same row with a wrapped title is **90px** and draws at 90 (ADR 0030,
ADR 0031). Three rows had already been over their tokens for as long as the
tokens existed — the note row by 34px, the protocol card by 14, the person row
by 3 — so the fixed-height reading was false before the wrapped title arrived.

### The timeline crop

| Token | px | Used for |
|---|---|---|
| `timeline-crop` | 560 | The Day view's axis viewport |
| `timeline-crop-short` | 480 | The same viewport when the band is four rows |
| `month-cell` | 115 | The Month view's cell height |

**These are not a fifth row height**, which is why they are their own scale: a row
token says how tall something is, these say **how much of a Day the frame affords**
(`05-modules/calendar.md` §The fold) and **how tall a Month cell is at six fixed
rows** (§The Month's fit, where the cell measures 50 × 115px and the fixed row count
is what makes a mark mean the same thing in January as in June). The first two are
measurements from `design/calendar-lab.html` at 390 × 844, and the second exists
because *"a wider band costs the axis room"* — the crop and the band divide one
screen between them.

### Duration and easing

Defined fully in `03-experience/motion-vocabulary.md`. Tokens:

| Token | Value |
|---|---|
| `duration-instant` | 100ms |
| `duration-fast` | 150ms |
| `duration-default` | 200ms |
| `duration-slow` | 250ms |
| `duration-deliberate` | 400ms |
| `duration-longpress` | 400ms |
| `ease-standard` | cubic-bezier(0.2, 0, 0, 1) |
| `ease-exit` | cubic-bezier(0.4, 0, 1, 1) |

### Token file

The source of truth is `src/ui/tokens.ts`, which exports the above
as a typed object, and `tailwind.config.ts`, which maps them into
Tailwind's theme. The Tailwind config disables arbitrary values.

    // tailwind.config.ts (shape)
    export default {
      theme: {
        extend: {
          spacing: { /* space-1 ... space-10 */ },
          fontSize: { /* type-* */ },
          colors: { /* bg-*, surface-*, border-*, text-*, accent-*,
                       danger-*, success-*, warning-*, stale-*,
                       glass-*, glow-* */ },
          borderRadius: { /* radius-* */ },
          boxShadow: { /* elevation-* */ },
          backdropBlur: { /* blur-glass-* */ },
          backdropSaturate: { /* saturate-glass */ },
          backgroundImage: { /* ambient */ },
          transitionDuration: { /* duration-* */ },
          transitionTimingFunction: { /* ease-* */ },
        },
      },
      corePlugins: {
        // disable anything that allows raw values
      },
    }

**Arbitrary values are prohibited.** A linter
(`eslint-plugin-tailwindcss` with `no-arbitrary-value`) fails the
build if it sees `p-[17px]`, `text-[15.5px]`, `bg-[#f3f3f3]`, etc.

## Examples

**Correct.**

    <button class="h-control-md px-space-5 gap-space-3 rounded-md
                   bg-accent-default text-text-inverse type-subhead">
      Save
    </button>

Every value is a token. No raw pixels. No hex codes.

**Wrong.**

    <button class="h-[41px] px-[18px] gap-[6px] rounded-[7px]
                   bg-[#2f6feb] text-[15px]">
      Save
    </button>

Every value is arbitrary. Even if the visual result looks close,
this button will not match the next one the AI generates, because
there is no shared rule.

**The stale annotation.**

    <span class="type-caption bg-stale-bg text-stale-text
                 px-space-2 py-space-1 rounded-sm">
      as of 2026-03-14
    </span>

Uses tokens. Never uses red. Labels without alarm.

**The glass pane.**

    <section class="rounded-xl border border-glass-border bg-glass-tint
                    shadow-elevation-glass backdrop-blur-glass
                    backdrop-saturate-glass">
      ...
    </section>

The tint, the border, the shadow and the blur are all tokens; `glass` is a
material, so a surface names the material rather than inventing an alpha and a
blur radius (ADR 0044). Text inside stays on `text-primary`/`text-secondary` —
the tint is transparent, the text colour is not.

## What this doc must NOT do

- This doc does not define components. It defines the values
  components reference. Components live in the codebase and their
  behavior in `05-modules/` and `06-flows/`.
- This doc does not define layouts. It defines the atoms layouts
  are built from. Layout patterns are per-screen.
- This doc does not define motion behavior. It lists duration and
  easing tokens. Behavior lives in
  `03-experience/motion-vocabulary.md`.
- This doc does not define brand voice or copy. It defines visual
  values. Copy lives in `05-modules/` and `06-flows/`.
- This doc does not include illustrations, logos, or custom icons.
  Those are assets, not tokens.
- This doc does not define platform-specific overrides (iOS vs.
  Android safe areas, for example). Those are implementation
  details, not tokens.