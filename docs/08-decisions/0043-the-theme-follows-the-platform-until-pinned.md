# ADR 0043 — The Theme Follows the Platform Until It Is Pinned

- **Status:** Accepted
- **Date:** 2026-12-09
- **Deciders:** [founder]

## Context

Dark mode followed `prefers-color-scheme` and had no control. That is a good
default for a local-first app with no settings screen yet, but it made the
light palette unreachable: a user on a dark platform could not see the warm
paper surface the token doc calls one half of the app's identity, and a user
who wanted the ink palette on a light platform could not choose it.

`05-modules/settings.md` already names a `theme` setting, and the root shell
already described itself as following the platform *"until the `theme` setting
is wired."* This records the wiring.

## Decision

**The theme preference has three values — `system`, `light`, `dark` — and is
stored client-locally.**

1. `system` is the default. While it is selected, the document listens to
   `prefers-color-scheme` and repaints when the platform changes.
2. `light` and `dark` pin the palette and ignore the platform.
3. The preference is written to `localStorage` under `sw-theme-preference`,
   beside the onboarding marker and the nudge ledger. It is a fact about this
   install, not an entry in the log.
4. One provider owns the value. It applies the `dark` class to `<html>` and
   exposes the resolved palette, so the control's checkmark and the painted
   surface cannot disagree.
5. The control lives in the header's trailing slot in every mode, because there
   is no settings screen yet. When one arrives, the control can move without a
   token or a surface changing.

## Consequences

- The first paint still follows the server's `:root` variables; the stored
  preference is read in an effect, which is the same rule the rest of the shell
  follows so server and client agree.
- A browser that denies local storage gets `system` every launch and never an
  error.
- The three-value control is a menu, not a toggle. A boolean would have made
  "follow the platform" unreachable after the first click.

## Alternatives considered

- **A boolean light/dark toggle.** Rejected: it silently drops the platform
  preference the app started with.
- **A settings-screen-only control.** Rejected for now: the screen does not
  exist, and a preference nobody can reach is not a preference.
- **A server/user setting in the log.** Rejected: the theme is device-local,
  like text size, and syncing it would make one device's choice override
  another's.
