# CSS Utility Rules

Apply to `packages/dialtone-css/**`, especially `lib/build/less/utilities/**`.

## Location And Naming

- Token-stop utilities (such as `d-p-100` and `d-pbs-100`) are generated from `packages/dialtone-css/postcss/constants.cjs` through `dialtone-generators.cjs` and are in no Less file. Hand-written utilities live in the Less files under `lib/build/less/utilities/`. Other utilities include `d-d-flex`, `d-w100p` and `d-mbs-auto`.
- Shorthands: `d` display, `p` padding, `m` margin, `w` width, `h` height, `fw` font weight, `fs` font size, `fc` color, `bgc` background color, `c` cursor.
- Sides use logical letters: `bs` and `be` for block start and end, `is` and `ie` for inline start and end, as in `d-pbs-100` and `d-mie-100`. `x` and `y` are the inline and block axes. For margin, padding and token-stop inset classes, the physical `t`, `r`, `b` and `l` names (such as the inset `d-t-100`) share one rule with the logical name; lookup marks the margin and padding ones deprecated. Use the logical name in new code. Percentage and calc insets (`d-t50p`, `d-t100p-calc`) and border side, width and style classes (`d-bt`, `d-btw1`, `d-bts-dashed`) have physical names only, and `d-bbs-dashed` is block-end, not block-start.
- Search existing utilities before adding a new one (the Dialtone MCP `search_utility_classes` tool or the CLI).
- Prefer primitive component props before utilities when a primitive already covers the concern. For example, use DtBox for token-backed container surface, spacing, sizing, positioning, logical insets, and z-index; keep utilities for non-DtBox elements, responsive variants, calc coordinates, resets, arbitrary coordinates, and local escape hatches.

## Color Utilities

- Color utilities use semantic tokens: foreground (`fc`) uses the foreground family, such as `--dt-color-foreground-primary`; surface (`bgc`) the surface family, such as `--dt-color-surface-primary`; border (`bc`) the border family, such as `--dt-color-border-default`.
- App chrome on the shell surface (top bar, rail, sidebar), not page content, uses the shell family, such as `d-fc-shell-primary`, `d-bgc-shell-default`, `d-bc-shell-default` and `d-divide-shell-default`. Its action and mention groups have font and background classes, such as `d-bgc-shell-action-muted-selected` and `d-fc-shell-mention-primary`. An action color with default, hover and active tokens is one class with the states built in, such as `d-bgc-shell-action-muted`; it has no `h:`, `f:` or `fv:` version. The shell base, logo and presence tokens have no class.
- Use the semantic class, for example `d-fc-critical`. Base palette color utilities are deprecated, and the ESLint rule `deprecated-base-color-classes` flags them.
- Generated color utilities use OKLCH relative color syntax so opacity utilities work, for example `oklch(from var(--dt-color-foreground-primary) l c h / var(--fco, alpha))`. Without an opacity utility the `alpha` keyword keeps the token's own opacity; an opacity utility such as `d-fco50` sets `--fco` (`--bgo` for backgrounds, `--bco` for borders). Tokens listed in `OKLCH_EXCLUDED_COLORS` in `constants.cjs` use a plain `var()`.
- The HSL channel variables (`-h`, `-s`, `-l`, `-hsl` and `-hsla` on color tokens) no longer exist.

## Selectors

- Keep selectors flat. Reach for `:where()` only for conditions that should add no specificity, and check the compiled CSS for what wins.

## Deprecating A Class

- Put `// @deprecated Use .d-new-class` unindented, on the line directly above an unindented Less rule whose selectors are all plain classes, as `components/input.less` does for `d-input--error` inside its `@layer` block. An indented note inside another rule, or one above a nested `&--x` or a `:hover` selector, is not read. The docs build turns it into lookup metadata, so CLI and MCP lookups show the class as deprecated with the existing classes the note names as replacements. A test fails when a note sits anywhere else or names no replacement class the Less source defines.

## Token Usage

- Use `var(--dt-*)` custom properties for any value a design token covers: color, spacing, size, radius, shadow and type. For z-index, use the `--zi-*` variables (`var(--zi-base)`) or the `d-zi-*` utilities. Do not hardcode raw values. CSS keywords such as `flex` or `none` stay as they are.
- Prefer semantic tokens where they exist.
- Use token-stop class names such as `d-p-100` and `d-h-25`. Pixel-suffixed names such as `d-p8` and `d-h16` are deprecated, and the ESLint rule `deprecated-pixel-utility-classes` flags them.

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

- Consuming apps generate responsive variants such as `sm:d-d-flex` with `postcss-responsive-variations`, from each app's own class list. dialtone-css does not configure them, so a new utility needs no responsive work here. The breakpoints are in `packages/postcss-responsive-variations/index.js`.

## Verification

- Build CSS when utilities or component styles change: `pnpm nx run dialtone-css:build`.
- Lint: `pnpm nx run dialtone-css:lint`.
- Verify new classes appear in generated output and are documented/discoverable when required.
