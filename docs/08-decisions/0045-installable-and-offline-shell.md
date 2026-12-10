# ADR 0045 — Installable, and the Shell Is Offline

- **Status:** Accepted
- **Date:** 2026-12-09
- **Deciders:** [founder]

## Context

The log is local-first and survives a reload, but the application around it did
not: there was no manifest, no icon, and no service worker, so Chrome on a phone
had nothing to install and an offline launch showed the browser's error page over
a log that was present the whole time.

The app is deployed to Vercel over HTTPS, which is the one transport requirement
Chrome's install prompt has. What was missing was the surface: a manifest with
192px and 512px icons, a `start_url` inside a scope, a standalone display mode,
and a service worker with a fetch handler.

Two constraints from the existing set apply:

1. **No update notices** (ADR 0020). A new shell is picked up on the next cold
   launch; the worker must not add an "update available" banner.
2. **Nothing blocks a write.** Registration is an enhancement, and a browser
   without workers, or a failed registration, still runs the app.

## Decision

**Ship a hand-written manifest and service worker, with the icons generated from
the existing brand mark.**

1. **The manifest** (`public/manifest.webmanifest`) declares `id`, `start_url`
   and `scope` as `/`, `display: standalone` (with `minimal-ui` as the override),
   `background_color` `#FFFDF9` (the paper ground, so the splash does not flash
   black), `theme_color` `#0F766E` (the accent), and the app's name and
   description. It carries `icon-192`, `icon-512` and a separate
   `maskable-512`, plus shortcuts to Tasks, Habits and Notes.
2. **The icons** (`public/icons/`) are rendered from the FlaskConical mark the
   rail already uses, white on the accent gradient. The maskable variant keeps
   the glyph inside the safe zone; the Apple touch icon is opaque at 180px; the
   favicon is the same mark as SVG.
3. **The worker** (`public/sw.js`) is versioned by a `VERSION` constant. Install
   precaches the shell, the manifest and the icons, then reads the build's
   `/assets/...` URLs out of the shell and caches those too — caching only `/`
   would deliver HTML with no JavaScript on the first offline launch. Navigations
   are network-first with the cached shell as the fallback; hashed assets and
   icons are cache-first. Non-GET requests and cross-origin requests are left
   alone, so server functions are never replayed from a cache.
4. **Registration happens in production only** (`ui/pwa.ts`). A worker in `vite
   dev` would cache dev modules and fight HMR; the install prompt is a fact about
   the deployed origin, not about localhost.
5. **The document head carries the install surface**: the manifest link, the SVG
   favicon, the Apple touch icon, a `theme-color` per colour scheme, and the
   `mobile-web-app-capable`/`apple-mobile-web-app-*` names for the same fact.
6. **Vercel is told the worker is not cacheable**: `sw.js` revalidates with
   `Service-Worker-Allowed: /`, the manifest is served as
   `application/manifest+json`, and icons are immutable.

## Consequences

- Chrome on Android offers Install once the page is loaded over HTTPS. iOS uses
  Add to Home Screen and reads the manifest's name, colours and Apple icon.
- An installed app opens offline after its first online visit. The first visit
  itself still needs the network — the worker cannot precache bytes it has never
  seen.
- A deploy is picked up on the next online launch, because navigations go to the
  network first. There is no prompt, which is ADR 0020's rule rather than an
  omission.
- Changing the caching strategy or the precache list means bumping `VERSION`;
  activate deletes every other `small-wins-*` cache.
- The worker is same-origin and GET-only by construction. It adds no behaviour to
  the log, the sync protocol, or the server functions.
- The install icons are build inputs, not tokens: they are brand assets, and the
  colour values are the accent's own hexes, captured once in the asset.

## Alternatives considered

- **`vite-plugin-pwa` or Workbox.** Rejected: the whole strategy is about 100
  lines and the plugin would generate a manifest and a precache manifest that
  this app would then have to keep in step with its own docs. The dependency
  buys nothing the app does not already know.
- **Cache-first navigations.** Rejected: a cache-first shell pins an old deploy
  until the cache is manually cleared, which is exactly the "old client" problem
  ADR 0020 avoided by having no update prompt.
- **Precaching only `/`.** Rejected: the first offline launch would have the
  document and no boot script. Reading the asset URLs out of the shell is the
  smallest thing that makes the launch real.
- **Caching POSTs or server functions.** Rejected: the log's writes are local,
  and replaying a server response from a cache would be a correctness bug, not an
  offline improvement.
