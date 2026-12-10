# ADR 0044 — Glass Is a Material, Not a Palette

- **Status:** Accepted
- **Date:** 2026-12-09
- **Deciders:** [founder]

## Context

The shell was flat paper: a painted header, a dock with a 1px rule, and cards
that differed from the page only by a border. That is a coherent instrument, but
on a phone it read as dull — every surface had the same value, and the dock in
particular disappeared against the content above it.

Glassmorphism is the requested direction, and it collides with three rules the
project already enforces:

1. **The token set is closed.** A translucent surface, a blur radius and a
   saturating backdrop are visual values, so they have to be tokens, and adding
   tokens requires this ADR (`03-experience/design-tokens.md`).
2. **Arbitrary values fail the build.** `bg-white/70` and `backdrop-blur-[20px]`
   are lint errors, so the material cannot be improvised at one call site.
3. **There are no springs.** `03-experience/motion-vocabulary.md` closes the
   catalog at two easings and six durations and forbids overshoot. A motion
   library may implement the vocabulary; it may not add to it.

There was also a defect the change exposed: the header carried `top-0` and the
swipe reveal carried `inset-0`, but the spacing scale's keys are `space-*`, so
neither class existed. The header never stuck and the reveal's ground never
painted. A glass header that does not stick is not a glass header.

## Decision

**Add one glass material, built from tokens, to the chrome and the floating
layers — not to the content.**

1. **Colour tokens, in both modes.** `glass-tint` (72% ground),
   `glass-tint-strong` (88%, for chrome that must stay readable),
   `glass-border`, `glass-accent` (the active mark's tint), `glass-sheen` (the
   inset top edge), `glass-shadow`, plus `glow-accent` and `glow-warm` for the
   ambient wash. Light is warm paper glass; dark is ink glass with a violet
   second glow.
2. **A blur scale and a saturation token.** `blur-glass` (20px),
   `blur-glass-sm` (12px), `blur-glass-lg` (32px), and `saturate-glass`
   (170%). Classes are `backdrop-blur-glass`, `backdrop-blur-glass-sm` and
   `backdrop-saturate-glass`.
3. **Two elevations.** `elevation-glass` for cards and
   `elevation-float` for chrome that floats (the dock, the toast, menus). Both
   are the same recipe: a soft ground shadow plus a 1px inset sheen. That
   expands the elevation set from five to seven, and the token doc says so.
4. **The ambient wash is a background image token.** `bg-ambient` is three
   radial gradients over the ground, drawn on one fixed layer behind the
   content. Glass needs something behind it to refract; a flat ground is why a
   translucent surface reads as merely grey.
5. **Where glass is allowed.** The sticky header, the rail and dock, the
   capture field, the scope control, the empty state, the sheet, menus and the
   tooltip. The toast carries the edge, sheen and float shadow but sits on an
   opaque raised ground, because a consequence surface can land over a dark
   empty-state headline and must not borrow its contrast from what is behind it.
   Task rows stay flat: ADR 0030 gives a row no frame, and the swipe surface
   needs an opaque moving layer to hide its reveal. A translucent row would show
   the reveal's colour through it.
6. **The active mark is a frosted accent pill.** On mobile the dock floats
   inset from the screen edge and the active item is a `glass-accent` pill
   behind its icon and label; the rail keeps its 3px leading bar; the scope
   control draws the same pill, so a selected scope and a selected mode are the
   same mark. The pill slides on the mode-switch transition — `duration-default`,
   `ease-standard`.
7. **Framer Motion implements the vocabulary; it does not extend it.** The
   dock and scope indicators are shared layouts (`layoutId`), and the content
   cross-fade is a 200ms opacity tween. Every transition is a tween with
   `ease-standard`; there are no springs. `MotionConfig reducedMotion="user"`
   collapses the transform animations for a user who asks for less motion.
8. **Fix the two no-op utilities.** `top-0` becomes `top-space-0` on the header
   and `inset-0` becomes `inset-space-0` on the swipe reveal.

## Consequences

- The dock now floats with air around it, so the shell's bottom clearance
  (`pb-space-10`) still clears it and the toast sits above it at
  `bottom-space-10` + `mb-space-5`.
- `backdrop-filter` is required for the refraction; every current engine has
  it. Without it the 72–88% tint still paints, so the surface degrades to a
  translucent paper rather than to nothing.
- The ambient layer is fixed, so it costs one composited layer and does not
  scroll. Blurring under the header and dock is then stable instead of chasing
  the page.
- Text colour is unchanged: it stays on the ground tokens, and the tint's alpha
  keeps `text-primary` and `text-secondary` above their contrast floors. Axe
  remains the check.
- The visual snapshots change, and the phone dock is now the reference the
  other viewports are compared against.
- A future glass surface has to name one of these tokens. It cannot invent a
  blur radius, a tint, or a shadow.

## Alternatives considered

- **Glass with no motion library.** Rejected: the sliding pill is a shared
  layout between two rendered elements, and hand-rolling the FLIP would be more
  code than the dependency and harder to honour reduced motion in.
- **A heavier blur.** Rejected: at 40px the content under the header stops
  reading as content, and the GPU cost on a mid-range phone is real for a
  material that is chrome.
- **Glass on every row and card.** Rejected: rows have no frame by ADR 0030,
  and the swipe surface must stay opaque. The content layer keeps its paper.
- **White-on-glass text for the material look.** Rejected: white text cannot
  meet contrast on a 72% paper tint in light mode, and the token set has no
  mode-neutral text colour.
