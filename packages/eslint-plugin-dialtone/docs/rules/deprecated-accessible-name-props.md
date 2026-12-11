# deprecated-accessible-name-props

Detects deprecated names for props whose only job is an accessible name. Each one now takes the name of the ARIA attribute it sets, so you write the real attribute (`aria-label`, `aria-labelledby`) and Vue binds it to the prop.

## Rule Details

The deprecated names still work, and warn once per page in development, until the next major version removes them.

### What it flags

| Component | Deprecated | Use |
| --- | --- | --- |
| `dt-collapsible` | `aria-labelled-by` / `ariaLabelledBy` | `aria-labelledby` |
| `dt-segmented-control-item` | `label` | `aria-label` |
| `dt-tab` | `label` | `aria-label` |
| `dt-tab-group` | `label` | `aria-label` |
| `dt-tab-overflow` | `label` | `aria-label` |

`label` on other components, such as `dt-input` or `dt-breadcrumb-item`, is visible text and isn't flagged.

The rule reads the component metadata of the `@dialpad/dialtone` or `@dialpad/dialtone-vue` your project declares, and flags a name only when the installed component has its replacement. On an older version, it flags nothing for that component, so the fix never moves a name onto a prop the component doesn't have yet.

### Examples of **incorrect** code

```vue
<dt-segmented-control-item value="grid" label="Grid view">
  <template #startIcon>...</template>
</dt-segmented-control-item>

<dt-collapsible anchor-text="Details" :aria-labelled-by="headingId">
  ...
</dt-collapsible>
```

### Examples of **correct** code

```vue
<dt-segmented-control-item value="grid" aria-label="Grid view">
  <template #startIcon>...</template>
</dt-segmented-control-item>

<dt-collapsible anchor-text="Details" :aria-labelledby="headingId">
  ...
</dt-collapsible>
```

## Autofix

The fix renames the attribute and keeps your casing: `label` becomes `aria-label`, `ariaLabelledBy` becomes `ariaLabelledby`. A same-name shorthand keeps its variable: `:label` becomes `:aria-label="label"`. The rule reports without fixing when the element already passes the new name, or has an object binding (`v-bind="attrs"`) or a dynamic one (`:[key]`) that could: you choose which value to keep.

The rule reads template attributes only. It can't see an old name inside `v-bind="obj"`, behind a dynamic argument, or in a render function; there, the development warning catches it.

## When Not To Use It

If you are not ready to rename these props and want to suppress the warnings.
