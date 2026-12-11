---
title: Migrating accessible-name props to aria-label and aria-labelledby
description: Props whose only job is an accessible name now take the name of the ARIA attribute they set. The old names still work, warn in development, and have an ESLint rule with autofix.
keywords: ["aria-label", "aria-labelledby", "accessible name", "label prop", "deprecation"]
---

## TLDR

> [!WARNING] Deprecated, not removed
> Five props are renamed after the ARIA attribute they set. The old names keep working until the next major version, and warn once per page in development. Enable the `deprecated-accessible-name-props` ESLint rule to find and rename them.

## What changed

| Component | Deprecated | Use |
| --- | --- | --- |
| DtSegmentedControlItem | `label` | `aria-label` |
| DtTab | `label` | `aria-label` |
| DtTabGroup | `label` | `aria-label` |
| DtTabOverflow | `label` | `aria-label` |
| DtCollapsible | `ariaLabelledBy` / `aria-labelled-by` | `aria-labelledby` |

On these components, `label` never showed text: it only named the element for assistive technology, which made it easy to mistake for visible text. Now you write the real attribute and the component puts it where it belongs.

<div class="d-d-grid d-g-200 d-g-cols1 md:d-g-cols2">
<div>

**Before:**

```vue
<dt-segmented-control-item value="grid" label="Grid view">
  <template #startIcon="{ iconSize }">
    <dt-icon-grid :size="iconSize" />
  </template>
</dt-segmented-control-item>

<dt-collapsible anchor-text="Details" :aria-labelled-by="headingId">
  ...
</dt-collapsible>
```

</div>
<div>

**After:**

```vue
<dt-segmented-control-item value="grid" aria-label="Grid view">
  <template #startIcon="{ iconSize }">
    <dt-icon-grid :size="iconSize" />
  </template>
</dt-segmented-control-item>

<dt-collapsible anchor-text="Details" :aria-labelledby="headingId">
  ...
</dt-collapsible>
```

</div>
</div>

## How the old and new names combine

- **Only the old name:** works as before, with a development warning.
- **Only the new name:** used.
- **Both:** the new name wins.
- **Neither:** the component renders as before.

Two attributes now reach the element they were always meant for:

- `aria-labelledby` on DtCollapsible names the content region. Before, it fell through to the component's root element.
- `aria-label` on DtTabGroup names the tab list. Before, it fell through to the wrapper around it.

## Migration

The ESLint rule is opt-in. Add it to your flat config, then run `eslint --fix`:

```js
// eslint.config.js
rules: {
  "@dialpad/dialtone/deprecated-accessible-name-props": "warn",
},
```

The rule flags an old name only when your installed Dialtone version has its replacement. The autofix keeps your casing and your bound variable. It doesn't fix an element that also has `v-bind="…"` or a dynamic binding, since those could already pass the new name. Old names inside render functions or `v-bind` objects aren't visible to the rule; the development warning names them. See the [rule's documentation](https://github.com/dialpad/dialtone/blob/staging/packages/eslint-plugin-dialtone/docs/rules/deprecated-accessible-name-props.md) for details.
