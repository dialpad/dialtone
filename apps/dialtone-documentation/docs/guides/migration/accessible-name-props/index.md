---
title: Migrating accessible-name props to aria-label and aria-labelledby
description: Props whose only job is an accessible name now take the name of the ARIA attribute they set. The old names still work and warn in development.
keywords: ["aria-label", "aria-labelledby", "accessible name", "label prop", "deprecation"]
---

## TLDR

> [!WARNING] Deprecated, not removed
> Five props are renamed after the ARIA attribute they set. The old names keep working until the next major version, and warn once per page in development. Rename them by hand.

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
- **Both:** the new name wins, unless it's `null` or `undefined`.
- **Neither:** the component renders as before.

Two attributes now reach the element they were always meant for:

- `aria-labelledby` on DtCollapsible names the content region. Before, it fell through to the component's root element.
- `aria-label` on DtTabGroup names the tab list. Before, it fell through to the wrapper around it.

## Migration

Rename by hand. To find the old names in templates, search for the attribute on each component's tag:

```bash
grep -rnE --include='*.vue' '<dt-(segmented-control-item|tab|tab-group|tab-overflow)[[:space:]]([^>]*[[:space:]:])?label[[:space:]]*=' src
grep -rnE --include='*.vue' 'aria-labelled-by|ariaLabelledBy' src
```

The first search reads kebab-case tags written on one line. For PascalCase tags (`<DtTab>`), change the tag names. It can still miss a tag, so also run your app in development: each component warns once per page with the old name and its replacement, including names passed in a `v-bind` object or a render function.

Keep the binding as it was when you rename: `label="Grid view"` becomes `aria-label="Grid view"`, and `:label="name"` becomes `:aria-label="name"`.

If an element passes both names, the old one still applies whenever the new one is `null` or `undefined`. Fold it into the new binding before you remove it: `label="Inbox" :aria-label="unreadName"` becomes `:aria-label="unreadName ?? 'Inbox'"`.

An ESLint rule to flag the old names is planned.
