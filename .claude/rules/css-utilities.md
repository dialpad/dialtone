---
paths:
  - 'packages/dialtone-css/**'
---

# CSS Utility Rules

## File Location

Token-stop utilities (such as `d-p-100`) are generated from `packages/dialtone-css/postcss/constants.cjs` through `dialtone-generators.cjs`; they are in no Less file. Hand-written utilities live in `packages/dialtone-css/lib/build/less/utilities/`. The 11 files: `backgrounds.less`, `borders.less`, `colors.less`, `effects.less`, `flex.less`, `grid.less`, `interactivity.less`, `layout.less`, `sizing.less`, `spacing.less`, `typography.less`.

## Naming Convention

Use token-stop names such as `d-p-100` and `d-pbs-100`. Other utilities include `d-d-flex`, `d-w100p` and `d-mbs-auto`.

Common shorthands: `d`=display, `p`=padding, `m`=margin, `w`=width, `h`=height, `fw`=font-weight, `fs`=font-size, `fc`=color, `bgc`=background-color, `c`=cursor. Sides use logical letters: `bs`/`be` (block-start/end) and `is`/`ie` (inline-start/end), as in `d-pbs-100` and `d-mie-100`; `x`/`y` are the inline and block axes. The physical `t/r/b/l` names are aliases of the same rule; don't use them in new code.

Before adding or recommending utilities, check whether a primitive component already exposes the same concern. Use DtBox for token-backed container surface, spacing, sizing, positioning, logical insets, and z-index. Keep utilities for non-DtBox elements, responsive variants, calc coordinates, reset values, arbitrary coordinates, and local escape hatches.

## Color Utilities

Color utilities use semantic tokens, not base palette stops:

- `d-fc-*` (foreground) → `var(--dt-color-foreground-*)`
- `d-bgc-*` (surface) → `var(--dt-color-surface-*)`
- `d-bc-*` (border) → `var(--dt-color-border-*)`

Prefer semantic equivalents over base color utilities (e.g., `d-fc-critical` instead of `d-fc-red-600`). The ESLint rule `deprecated-base-color-classes` flags base color utility usage.

Generated color utilities use OKLCH relative color syntax for opacity support:

```css
.d-fc-primary {
  color: oklch(
    from var(--dt-color-foreground-primary) l c h / var(--fco, alpha)
  ) !important;
}
```

The `alpha` keyword preserves the source color's opacity when no opacity utility is applied. Opacity utilities (e.g., `d-fco50`) set the `--fco` / `--bgo` / `--bco` custom property to override it.

HSL channel variables (`--dt-color-*-h`, `-s`, `-l`, `-hsl`, `-hsla`) no longer exist.

## Token References — Mandatory

ALWAYS use `var(--dt-*)` custom properties for any value a design token covers (color, spacing, size, radius, shadow, type). Never hardcode raw values; CSS keywords such as `flex` or `none` stay as they are.

```less
// CORRECT
.d-p-100 {
  padding: var(--dt-spacing-100);
}
// WRONG
.d-p-100 {
  padding: 8px;
}
```

## Responsive Variants

Consuming apps generate responsive variants (e.g., `sm:d-d-flex`) with the `postcss-responsive-variations` plugin, from each app's own class list; dialtone-css does not configure them. Breakpoints: `sm:480px`, `md:640px`, `lg:960px`, `xl:1264px`.

## Build & Verify

- Build: `pnpm nx run dialtone-css:build`
- Lint: `pnpm nx run dialtone-css:lint`
- Use `search_utility_classes` MCP tool to check for duplicates before adding new utilities.
