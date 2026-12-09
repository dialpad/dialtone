---
title: Migrating Component Sizes to Numeric Scale
description: Component size props move from t-shirt labels (xs, sm, md) to a numeric ordinal scale (100, 200, 300). Extensible, predictable for humans and LLMs, backward-compatible. Migration tools included.
keywords: ["size prop", "t-shirt sizes", "numeric scale", "xs", "sm", "md"]
---

## TLDR

- Component `size` props now favor numeric values, e.g. `100` (xs), `200` (sm), `300` (md), `400` (lg), `500` (xl).
- T-shirt aliases still work — this is **not a breaking change**, and are marked to be sunset.
- Use the [ESLint rule](#eslint-rule) or [migration script](#migration-script) to update your code.
- Icon-family `size` props (`DtIcon`, `DtLoader`, `DtEmoji`, `DtEmojiTextWrapper`, `DtProgressCircle`, `DtBadge`'s `iconSize`) now also accept a `Number`, matching every other component.
- **Breaking change**: `DtModal`'s `size` prop (`default` / `full`) is removed and replaced by a `fullscreen` boolean. See [migration script](#migration-script).

## Why numeric?

- **Extensible.** Need a size between `sm` and `md`? Use `250`. No naming gymnastics like "smedium."
- **Consistent.** Same 100-unit convention as `dt-spacing-*`, `dt-layout-*`, `dt-icon-size-*`, and color scales.
- **Predictable for humans, engineers, and LLMs.** Bigger number = bigger size. LLMs will have an easier time reasoning about ordinal relationships without needing a lookup table. T-shirt labels can't be consistently interpolated or composed by humans or AI.

## Examples

<div class="d-d-grid d-g-200 d-g-cols1 md:d-g-cols2">
<div>

**Before**

```vue
<dt-button size="sm">
  ...
</dt-button>

<dt-text kind="headline" size="xl">
  ...
</dt-text>

<dt-input size="lg" label="Name" />
```

</div>
<div>

**After**

```vue
<dt-button :size="200">
  ...
</dt-button>

<dt-text kind="headline" :size="500">
  ...
</dt-text>

<dt-input :size="400" label="Name" />
```

</div>
</div>

## Size mapping

| T-shirt | Numeric | Description |
| --- | --- | --- |
| `xs` | `100` | Extra small |
| `sm` | `200` | Small |
| `md` | `300` | Medium (default) |
| `lg` | `400` | Large |
| `xl` | `500` | Extra large |
| `2xl` | `600` | Text headline only |
| `3xl` | `700` | Text headline only |

## What's affected

[DtButton](/components/button.html), [DtInput](/components/input.html), [DtSelectMenu](/components/select-menu.html), [DtSegmentedControl](/components/segmented-control.html), [DtText](/components/text.html), [DtToggle](/components/toggle.html), [DtChip](/components/chip.html), DtCodeblock, [DtEmptyState](/components/empty-state.html), [DtSkeleton](/components/skeleton.html), [DtSplitButton](/components/split-button.html), [DtFilterPill](/components/filter-pill.html), [DtCombobox](/components/combobox.html), [DtComboboxMultiSelect](/components/combobox-multi-select.html), [DtComboboxWithPopover](/components/combobox-with-popover.html), [DtTabGroup](/components/tab-group.html)

## What's not affected

- **Icon sizes** — the `100`-`800` icon scale itself is unchanged; icon-family components just now also accept `Number` values on the same scale (see below).
- **DtAvatar** — already migrated to numeric in a prior release.
- **CSS utility classes** — no changes. Numeric prop values map to the same CSS classes as before.

## Icon-family `size` props now accept `Number`

`DtIcon`, `DtLoader`, `DtEmoji`, `DtEmojiTextWrapper`, `DtProgressCircle`, and `DtBadge`'s `iconSize` prop previously only accepted `size="500"` (a string). They now also accept `:size="500"` (a number), matching every other Dialtone component. Existing string usage is unaffected.

## DtModal: `size` → `fullscreen`

> [!CRITICAL] Breaking change
> `DtModal`'s `size` prop is removed, unlike the t-shirt-to-numeric change above. Update any `size="full"` or `size="default"` usage before upgrading.

`DtModal`'s `size` prop (`default` / `full`) is replaced by a `fullscreen` boolean:

```vue
<!-- Before -->
<dt-modal size="full">...</dt-modal>

<!-- After -->
<dt-modal fullscreen>...</dt-modal>
```

The [migration script](#migration-script) below handles this transform alongside the t-shirt-to-numeric conversion.

## ESLint rule

`deprecated-tshirt-sizes` flags t-shirt size usage on Dialtone components and usually auto-fixes to numeric. For `DtText`, a supported static `kind + size` pair becomes a composed `variant` instead; both legacy props are removed. For example, `kind="body" size="sm"` becomes `variant="body-sm"`.

Add to your ESLint config:

```js
// eslint.config.js (flat config)
import dialtone from '@dialpad/eslint-plugin-dialtone';

export default [
  {
    plugins: { dialtone },
    rules: {
      'dialtone/deprecated-tshirt-sizes': 'warn',
    },
  },
];
```

Then run:

```bash
npx eslint --fix "src/**/*.vue"
```

**The rule handles:** `size`, `label-size`, `labelSize`, and `speed` props on `dt-*` and `Dt*` components.

**Skipped:** Dynamic bindings (`:size="computedValue"`), non-Dialtone components.

For Text, any explicit `variant` prevents autofixing its `size` prop; other size-related attributes keep their ordinary rule behavior. Text `size` conversions with spreads, dynamic arguments, conflicting composition props or uncertain directives require manual review. Unpaired Text sizes are reported without an autofix; numeric sizes paired with `variant` remain valid raw font-size overrides. Quoted t-shirt string literals in Text bindings are reported for manual review rather than fixed. See the [typography migration guide](../typography/#convert-existing-kind-and-size-pairs) for the separate opt-in `text-variant` stage, which also accepts supported numeric pairs and bound literals.

For Text with `kind` or `variant`, template-literal text such as ``:size="`sm`"`` is not reported. Review these bindings manually.

## Migration script

`dialtone-migrate --only tshirt-to-numeric` batch-transforms t-shirt sizes to numeric across your codebase.

### Preview changes

```bash
npx dialtone-migrate --only tshirt-to-numeric --dry-run --cwd ./src
```

### Apply changes

```bash
npx dialtone-migrate --only tshirt-to-numeric --cwd ./src
```

### Apply all without prompting

```bash
npx dialtone-migrate --only tshirt-to-numeric --yes --cwd ./src
```

**The script handles:**

- `.vue`, `.md`, `.html`, `.js`, `.ts`, `.jsx`, `.tsx` files
- Multiline component tags
- Any prop ending in `size`, `Size`, `speed`, or `Speed` (future-proof)
- `DtModal`'s `size="full"` → `fullscreen` and `size="default"` → removed

**Skipped:**

- Already v-bound props (`:size="..."`)
- Non-Dialtone components
- Non-scale size props (`button-width-size`, `background-size`, `font-size`)

## Dynamic bindings

The ESLint rule flags quoted t-shirt string literals inside dynamic bindings (`:size="'sm'"`, `:size="condition ? 'sm' : 'md'"`), but cannot auto-fix them. The migration script skips dynamic bindings entirely. Both require manual review.

### Ternary expressions

<div class="d-d-grid d-g-200 d-g-cols1 md:d-g-cols2">
<div>

**Before**

```vue
<dt-button :size="isCompact ? 'sm' : 'md'" />
```

</div>
<div>

**After**

```vue
<dt-button :size="isCompact ? 200 : 300" />
```

</div>
</div>

### Computed properties

<div class="d-d-grid d-g-200 d-g-cols1 md:d-g-cols2">
<div>

**Before**

```js
computed: {
  buttonSize () {
    return this.isLarge ? 'lg' : 'md';
  },
}
```

</div>
<div>

**After**

```js
computed: {
  buttonSize () {
    return this.isLarge ? 400 : 300;
  },
}
```

</div>
</div>

### Lookup maps

<div class="d-d-grid d-g-200 d-g-cols1 md:d-g-cols2">
<div>

**Before**

```js
const sizeMap = {
  compact: 'sm',
  default: 'md',
  spacious: 'lg',
};
```

</div>
<div>

**After**

```js
const sizeMap = {
  compact: 200,
  default: 300,
  spacious: 400,
};
```

</div>
</div>

### Props from parent

If a parent component passes a t-shirt string to a child's `size` prop, update the parent — the child already accepts numeric.
