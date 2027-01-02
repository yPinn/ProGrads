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
the light theme on the `bg` page (`#e9e5db`):

- `primary` clears AA at **5.03:1**, `text-muted` at 5.94:1 and `text-dimmed` at 4.96:1. `text-dimmed`
  drops below AA on the recessed fills.
- The status markers (`success`/`warning`/`error`/`info`) are fills and icon tints, not text colours.
  Use their `-ink` step for status text.

### Accepted tradeoffs

The warm low-contrast palette makes a few non-text values dip below the 3:1 WCAG 1.4.11 target;
kept deliberately for the calm editorial look:

- **Secondary button and card edges** use the softer surface border. Enabled form fields use the
  higher-contrast control border described in the [design system](../../../docs/08-design-system.md).
- **`primary` text on `bg-elevated`** ≈ 4.3:1 — just under AA; prefer ink text inside elevated panels.
  Cards are lighter than the page, so links on them clear AA (5.95:1).
- **Skeletons** are intentionally quiet; bumped to `border-accented` so the shape survives
  `prefers-reduced-motion`, but they remain low-contrast by design.
