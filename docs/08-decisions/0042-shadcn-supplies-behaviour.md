# ADR 0042 — shadcn Supplies Behaviour, the Tokens Supply Identity

- **Status:** Accepted
- **Date:** 2026-12-09
- **Deciders:** [founder]

## Context

`03-experience/components.md` has named shadcn/ui as the component baseline
since it was written, and the division it draws is explicit: shadcn supplies
behaviour, the doc supplies identity. Nothing in the codebase honoured that
division. `src/ui/components/` held hand-rolled buttons, inputs, sheets and
menus, each re-deriving focus handling and disabled states from strings, and
the result read as a generic dark app rather than the lab notebook
`01-foundation/identity.md` asks for.

Two constraints had to survive the change:

1. The token set is closed and enforced. `eslint-plugin-tailwindcss` fails an
   arbitrary value, so shadcn's default `bg-primary`, `h-9`, `rounded-lg`
   classes cannot be pasted in.
2. Light and dark are one token set with two value sets, emitted from
   `src/ui/tokens.ts`. A second palette in `app.css` would be the drift the
   token doc exists to prevent.

## Decision

**Adopt shadcn's primitives, reskinned onto the existing tokens, and keep the
component source in this repository.**

1. `components.json` points the CLI at `src/ui/components/ui` and
   `src/ui/lib/utils.ts`. A primitive added later lands in the same place and is
   adapted by hand; the project never consumes shadcn's default theme.
2. `cn()` is `clsx` + `tailwind-merge`. It resolves conflicts between utilities
   and introduces no values.
3. The first primitives are Button, Input, Textarea, Label, Card, Badge,
   Separator, RadioGroup (the scope segmented control), Tooltip, DropdownMenu
   and the existing Radix Dialog sheet. Every class is a token class; the
   linter continues to be the authority.
4. The shell, rows, timeline, compliance chart and capture field stay custom.
   They are the app's identity and shadcn has no primitive for them.

## Consequences

- Focus handling, escape keys, scroll locking, menu positioning and radio
  keyboard navigation are Radix's rather than ours.
- A future `shadcn add` works without a second design system, but the generated
  file must be restyled before it ships. That is the cost of the choice.
- Components can be edited in place, so a primitive that needs an app-specific
  state is changed rather than wrapped three times.
- The design language now has one visible source: the token doc. shadcn's
  default look cannot leak in because its colour and spacing names do not exist
  in the Tailwind theme.

## Alternatives considered

- **Keep hand-rolling primitives.** Rejected: every new control re-derived the
  focus ring and disabled treatment, and the drift was visible between modes.
- **Use shadcn's CSS variables as the theme.** Rejected: it would create a
  second palette beside `src/ui/tokens.ts`, exactly the two-sources defect the
  token doc forbids.
- **Adopt a full component library (MUI, Chakra).** Rejected: the app's value
  is the instrument-like surface, and a library's defaults would have to be
  fought on every screen.
