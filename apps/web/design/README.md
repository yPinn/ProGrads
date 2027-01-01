# Design tokens pipeline

`tokens.json` (DTCG) is the **source of truth** for the design system. Two artifacts are
generated from it (run together via `pnpm tokens:build`); the app's runtime CSS is mirrored
by hand against it.

```text
tokens.json  (DTCG, source of truth)
  ├─ to-legacy.mjs      → tokens.legacy.json       (Figma / Tokens Studio)
  ├─ to-designmd.mjs    → ../DESIGN.md             (agent-facing spec)
  ├─ (hand-mirrored)    → ../app/assets/css/*       (Tailwind v4 runtime)
  └─ verify-tokens.mjs  ← asserts the hand mirror matches (fails on drift)
```

- **`node design/to-legacy.mjs`** → `tokens.legacy.json` for the Figma Tokens Studio plugin.
  Validates that every `{alias}` resolves against the primitive set.
- **`node design/to-designmd.mjs`** → `../DESIGN.md` ([Google DESIGN.md](https://github.com/google-labs-code/design.md),
  alpha): the single agent-facing description of the system. Single-theme, so the **light**
  theme is canonical and dark is described in prose. Validate with:
  `npx @google/design.md lint ../DESIGN.md`.
- Tokens and interactive components are previewed together in the dev-only `/styleguide` route
  (real CSS, follows the light/dark theme switch).
- **`app/assets/css/{tokens,semantic}.css`** is the live Tailwind v4 source, **hand-mirrored** from
  `tokens.json` (no `tokens.json → CSS` generator yet). `tokens.css` `@theme` mirrors the `primitive`
  foundations; `semantic.css` `:root`/`.dark` mirror the `semantic-light`/`semantic-dark` colour sets
  (`--ui-*`, plus `--board*`). Edit both sides together.
- **`node design/verify-tokens.mjs`** (`pnpm tokens:verify`) asserts the mirror is in sync and **fails
  on any drift** — every semantic colour (both themes) and foundation value must match. It runs at the
  end of `tokens:build` and in lint-staged when `tokens.json` or the mirrored CSS is committed.
  Intentional exceptions (not mirrored to `--ui-*`) are documented in the script: `neutral` (Nuxt UI
  `app.config` `stone` ramp), `fontWeight` (Tailwind utilities), `letterSpacing.normal`.

After editing `tokens.json` **and its CSS mirror**, run `pnpm tokens:build` (regenerates both outputs
and verifies the mirror) and re-run the lint before committing.

## Contrast notes

The text and surface rules live in [DESIGN.md](../DESIGN.md) §Do's and Don'ts. Values below are for
the light theme on the `bg` page (`#f0eee9`):

- `primary` clears AA at **4.67:1**, `text-muted` at 5.97:1 and `text-dimmed` at 4.70:1. `text-dimmed`
  drops below AA on the recessed fills.
- The status markers (`success`/`warning`/`error`/`info`) are fills and icon tints, not text colours.
  Use their `-ink` step for status text.

### Accepted tradeoffs

The warm low-contrast palette makes a few non-text values dip below the 3:1 WCAG 1.4.11 target;
kept deliberately for the calm editorial look:

- **Form input resting borders** `border` on `bg` ≈ 1.2:1 (light) / 2.8:1 (dark) — the focus
  ring carries the interactive affordance.
- **`primary` text on `bg-elevated`** (links inside cards) ≈ 4.1:1 — just under AA; prefer ink
  text inside elevated panels.
- **Skeletons** are intentionally quiet; bumped to `border-accented` so the shape survives
  `prefers-reduced-motion`, but they remain low-contrast by design.
