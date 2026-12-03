# Detects usage of deprecated size tokens (no-deprecated-size-tokens)

Numeric size tokens (`--dt-size-300`, `--dt-size-300-negative`, `--dt-size-50-percent`) are deprecated in Dialtone 10. Their replacement depends on how the token is used, so this rule names the replacement for the declaration's property.

## Rule Details

The rule reports each occurrence once, including references written with spaces or a fallback, such as `var( --dt-size-300 , 4px)` or `var(--dt-x, var(--dt-size-300))`. It picks the context from the property, the same way the `size-to-layout` migration routes it:

| Property | Context | Example for `--dt-size-400` |
| --- | --- | --- |
| `padding`, `margin`, `gap`, `inset` and their longhands | spacing | `--dt-spacing-100` |
| `width`, `height`, `inline-size`, `block-size`, `flex-basis` and their min and max forms | layout | `--dt-layout-8px` |
| `border`, `border-width`, `outline` | border | `--dt-size-border-400` |
| `border-radius` and its corners | radius | `--dt-size-radius-400` |
| anything else, such as `top` or `transform` | layout, as a last resort | `--dt-layout-8px` |

Custom properties follow their name: `--badge-gap` is spacing and `--popover-border-width` is border.

When the context has no replacement token, the rule still warns and names the gap, for example "No token for width (layout): no layout token at 4px". A replacement that changes the value is marked `≈` with the change, for example `--dt-size-825` in `width` names `--dt-layout-250` (164px → 160px). A replacement the migration won't make for you is marked manual. That includes any reference with spaces or a fallback inside `var()`.

`--dt-size-border-*`, `--dt-size-radius-*` and `--dt-size-base` are not deprecated and are not reported.

Examples of **incorrect** code for this rule:

```css
.card {
  padding: var(--dt-size-400);
  width: var(--dt-size-700);
  border-radius: var(--dt-size-300);
}
```

Examples of **correct** code for this rule:

```css
.card {
  padding: var(--dt-spacing-100);
  width: var(--dt-layout-100);
  border-radius: var(--dt-size-radius-300);
}
```

## Options

### `includeSpaceTokens`

Default `true`. The rule also reports `--dt-space-*` tokens, so existing configurations that enable only this rule keep flagging them. Set it to `false` when you also enable [`no-deprecated-space-tokens`](./no-deprecated-space-tokens.md), so each space token is reported once:

```js
"@dialpad/stylelint-plugin-dialtone/no-deprecated-size-tokens": [true, { includeSpaceTokens: false }]
```

The `recommended` preset sets it to `false`. The default is expected to change to `false` in the next major release.

## Migration

When the replacement a message recommends for that property is one the migration makes, the message includes its command, pinned to the exact `@dialpad/dialtone-css` version that has the fixed helper. Its dry run lists the files it would change; run it again without `--dry-run` to apply it, then review the diff. See the [layout and spacing migration guide](https://dialtone.dialpad.com/guides/migration/layout-and-spacing-tokens/).
