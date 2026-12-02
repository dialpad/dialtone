# Detects usage of deprecated success color tokens (no-deprecated-success-tokens)

Success-named color tokens have been deprecated in favor of `positive`-named tokens. This rule reports each occurrence of a deprecated success token and names its positive replacement.

## Rule Details

This rule reports every success token the Dialtone token source marks as deprecated: the `--dt-color-<role>-success-*` tokens, where `<role>` is one of `foreground`, `surface`, `border`, or `link`, and component tokens such as `--dt-badge-color-foreground-success` and `--dt-inputs-color-border-success`. It finds references written with spaces or a fallback, such as `var( --dt-color-foreground-success , green)`, and warns once per occurrence.

A replacement that doesn't match in every theme is marked `≈` with the difference. For example, `--dt-color-surface-success-subtle-opaque` is more opaque as `--dt-color-surface-positive-subtle-opaque` in dark themes.

Examples of **incorrect** code for this rule:

```css
.card {
  background-color: var(--dt-color-surface-success);
  border-color: var(--dt-color-border-success-subtle);
  color: var(--dt-color-foreground-success-strong);
}

.card a {
  color: var(--dt-color-link-success);
}

.card-inverted {
  color: var(--dt-color-foreground-success-inverted);
}
```

Examples of **correct** code for this rule:

```css
.card {
  background-color: var(--dt-color-surface-positive);
  border-color: var(--dt-color-border-positive-subtle);
  color: var(--dt-color-foreground-positive-strong);
}

.card a {
  color: var(--dt-color-link-positive);
}

.card-inverted {
  color: var(--dt-color-foreground-positive-inverted);
}
```

## Migration

When the replacement a message recommends is one the migration makes (the plain `var(--dt-…)` form), the message includes its command, pinned to the exact `@dialpad/dialtone-css` version that has the fixed helper. Its dry run lists the files it would change; run it again without `--dry-run` to apply it, then review the diff. See the [success to positive migration guide](https://dialtone.dialpad.com/guides/migration/success-to-positive/).
