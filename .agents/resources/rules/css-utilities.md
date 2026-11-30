# CSS Utility Rules

Apply to `packages/dialtone-css/**`, especially `lib/build/less/utilities/**`.

## Location And Naming

- Token-stop utilities (such as `d-p-100`) are generated from `packages/dialtone-css/postcss/constants.cjs`; hand-written utilities live in the Less files under `lib/build/less/utilities/`. Other utilities include `d-d-flex` and `d-w100p`.
- Search existing utilities before adding a new one.
- Prefer primitive component props before utilities when a primitive already covers the concern. For example, use DtBox for token-backed container surface, spacing, sizing, positioning, logical insets, and z-index; keep utilities for non-DtBox elements, responsive variants, calc coordinates, resets, arbitrary coordinates, and local escape hatches.

## Selectors

- Keep selectors flat. Reach for `:where()` only for conditions that should add no specificity, and check the compiled CSS for what wins.

## Token Usage

- Use `var(--dt-*)` custom properties. Do not hardcode raw colors, spacing, radius, z-index, typography, or sizing values.
- Prefer semantic tokens where they exist.

## Responsive Variants

- Consuming apps generate responsive variants such as `sm:d-d-flex` with `postcss-responsive-variations`, from each app's own class list. dialtone-css does not configure them, so a new utility needs no responsive work here.

## Verification

- Build CSS when utilities or component styles change.
- Verify new classes appear in generated output and are documented/discoverable when required.
