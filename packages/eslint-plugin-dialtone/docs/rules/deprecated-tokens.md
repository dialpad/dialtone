# Detects deprecated Dialtone design tokens in styles and strings (deprecated-tokens)

Some Dialtone tokens are deprecated in Dialtone 10: numeric size tokens (`--dt-size-300`), space tokens (`--dt-space-400`) and success color tokens (`--dt-color-foreground-success`). Stylelint covers stylesheets. This rule covers what Stylelint can't see: inline styles, style bindings and strings in JavaScript and TypeScript.

## Rule Details

The rule reports each occurrence once and names the replacement for the property the token is used with, or the gap when there is none. It reads:

- static `style="…"` attributes, by each declaration's property;
- `:style` and `v-bind:style` bindings, where an object key such as `paddingTop` picks the context, and string values are read as declarations;
- other static attribute values that contain `var(--dt-`;
- strings and template literals in `<script>` blocks and plain `.js`/`.ts` files, by their object key when they have one, or as declarations.

A token with no property, such as a bare `'var(--dt-size-500)'` string, gets the layout replacement, as the `size-to-layout` migration's last-resort rule does. Size replacements follow the same property routes as [`no-deprecated-size-tokens`](https://github.com/dialpad/dialtone/blob/staging/packages/stylelint-plugin-dialtone/docs/rules/no-deprecated-size-tokens.md). `≈` marks a replacement that changes the value, and "manual" one the migration won't make for you, including any reference with spaces or a fallback inside `var()`.

Examples of **incorrect** code for this rule:

```vue
<template>
  <div style="padding: var(--dt-size-300)" />
  <div :style="{ width: 'var(--dt-size-500)' }" />
</template>

<script>
const color = 'var(--dt-color-foreground-success)';
</script>
```

Examples of **correct** code for this rule:

```vue
<template>
  <div style="padding: var(--dt-spacing-50)" />
  <div :style="{ width: 'var(--dt-layout-25)' }" />
</template>

<script>
const color = 'var(--dt-color-foreground-positive)';
</script>
```

## Auto-fix

This rule is not auto-fixable. When the replacement a message recommends is one the migration makes, the message ends with its command, pinned to the exact `@dialpad/dialtone-css` version that has the fixed helper. Its dry run lists the files it would change; run it again without `--dry-run` to apply it, then review the diff.

## Options

No options.

## Further reading

- [Layout and spacing migration guide](https://dialtone.dialpad.com/guides/migration/layout-and-spacing-tokens/)
- [Success to positive migration guide](https://dialtone.dialpad.com/guides/migration/success-to-positive/)
