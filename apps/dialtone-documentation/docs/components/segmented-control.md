---
title: Segmented control
description: Single-select control for switching views, scopes, or modes.
status: new
thumb: true
storybook: https://dialtone.dialpad.com/vue/?path=/story/components-segmented-control--default
keywords: ["segmented control", "toggle group", "button toggle", "radio group", "d-segmented-control", "DtSegmentedControl", "dt-segmented-control", "single selection", "scope", "content switcher"]
combinator: DtSegmentedControl
---

## Usage

A segmented control is a **mutually exclusive**, single-select control where all options are visible at once. Only one item can be selected at a time, and there is always one item selected. It is commonly used to switch between different **views or formats of the same content** — such as toggling between grid and list view, or filtering between "All", "Favorites", and "Recent".

Each `dt-segmented-control-item` wraps a `DtButton` internally and inherits its slot and prop surface, including `#startIcon`, `#endIcon`, `#leading`, `#trailing`, `disabled`, and `label-class`.

### Segmented control vs. tabs

| | Segmented Control | Tabs |
| --- | --- | --- |
| **Purpose** | Switch between **views or formats** of the same content | Navigate between **distinct content sections** |
| **Content relationship** | Same data, different presentation (e.g., grid vs. list) | Different data in each section (the filing cabinet metaphor — each tab holds different papers) |
| **Hierarchy** | Lower-level, often **within** a tabbed section | Top-level content organization |
| **ARIA role** | `radiogroup` with `radio` items | `tablist` with `tab` items and associated `tabpanel`s |
| **Content panel** | None — consumers manage their own view switching | Built-in panel association via `aria-controls` |
| **Overflow** | `overflow="menu"`: a More menu | `overflow="scroll"` or `overflow="menu"` |

### Guidelines

<dialtone-usage>
<template #do>

- Use when presenting **2–5 mutually exclusive options** that control the same content area.
- Use concise labels — **1–3 words** that describe the view the user will see.
- Keep label lengths consistent across items for visual balance.
- Use for switching between **views or formats**: grid/list, all/filtered, map/satellite.
- Provide an `aria-label` on the segmented control that describes the purpose of the group.
- Give icon-only items an `aria-label`.

</template>

<template #dont>

- Don't use for **navigation between distinct content sections** — use <dt-link to="tabs.html">Tabs</dt-link> instead.
- Don't use for **binary on/off choices** — use a <dt-link to="toggle.html">Toggle</dt-link> instead.
- Don't use for **more than 5 options** — consider a <dt-link to="select-menu.html">Select Menu</dt-link> or <dt-link to="chip.html">Chip</dt-link> group.
- Don't mix text-only and icon-only items within the same control.
- Don't use to **trigger actions** — use a <dt-link to="button.html">Button</dt-link> or <dt-link to="button-group.html">Button Group</dt-link> instead.

</template>

</dialtone-usage>

### Choosing a selection control

| The question you're asking | Use |
| --- | --- |
| Pick one of 2 to 6 options that each need explaining, and the choice shapes what comes next | [DtChoiceCardGroup](choice-card.md) (choice cards) |
| Pick any of 2 to 8 options that each need explaining | [DtChoiceCardGroup](choice-card.md) with `multiple` |
| Pick one of 2 to 5 short labels that switch a view right away | [DtSegmentedControl](segmented-control.md) |
| Pick one of a few short, self-explanatory options in a dense form | [DtRadioGroup](radio-group.md) |
| Pick one of a few options, each with a one-line hint, in a dense form | [DtRadioGroup](radio-group.md) with DtRadio `description` |
| Pick any of a few short options in a dense form | [DtCheckboxGroup](checkbox-group.md) |
| Pick from many options, or keep them out of the way until asked | [DtSelectMenu](select-menu.md), [DtCombobox](combobox.md) or [DtComboboxMultiSelect](combobox-multi-select.md) |
| Turn one thing on or off | [DtToggle](toggle.md) or [DtCheckbox](checkbox.md) |
| Narrow a list of results | [DtFilterPill](filter-pill.md) or [DtChip](chip.md) |

## Variants

### Default

```vue demo
<!-- @wrapper -->
<div class="d-w100p">
  <dt-segmented-control v-model="selected" aria-label="View filter">
    <dt-segmented-control-item value="all">All</dt-segmented-control-item>
    <dt-segmented-control-item value="favorites">Favorites</dt-segmented-control-item>
    <dt-segmented-control-item value="recent">Recent</dt-segmented-control-item>
    <dt-segmented-control-item value="groups">Groups</dt-segmented-control-item>
  </dt-segmented-control>
</div>
```

### Borderless

Remove the border and padding from the container.

```vue demo
<!-- @wrapper -->
<div class="d-w100p">
  <dt-segmented-control v-model="selected" borderless aria-label="View filter">
    <dt-segmented-control-item value="all">All</dt-segmented-control-item>
    <dt-segmented-control-item value="favorites">Favorites</dt-segmented-control-item>
    <dt-segmented-control-item value="recent">Recent</dt-segmented-control-item>
    <dt-segmented-control-item value="groups">Groups</dt-segmented-control-item>
  </dt-segmented-control>
</div>
<!-- @code -->
<dt-segmented-control v-model="selected" borderless>
  ...
</dt-segmented-control>
```

### Hide divider

```vue demo
<!-- @wrapper -->
<div class="d-w100p">
  <dt-segmented-control v-model="selected" :show-divider="false" aria-label="View filter">
    <dt-segmented-control-item value="all">All</dt-segmented-control-item>
    <dt-segmented-control-item value="favorites">Favorites</dt-segmented-control-item>
    <dt-segmented-control-item value="recent">Recent</dt-segmented-control-item>
    <dt-segmented-control-item value="groups">Groups</dt-segmented-control-item>
  </dt-segmented-control>
</div>
<!-- @code -->
<dt-segmented-control v-model="selected" :show-divider="false">
  ...
</dt-segmented-control>
```

### Spread evenly

Items share space equally. Only applies in horizontal orientation.

```vue demo
<!-- @wrapper -->
<div class="d-w-750">
  <dt-segmented-control v-model="spreadSelected" spread="evenly" aria-label="Spread example">
    <dt-segmented-control-item value="1">1</dt-segmented-control-item>
    <dt-segmented-control-item value="two">Two</dt-segmented-control-item>
    <dt-segmented-control-item value="three">Three</dt-segmented-control-item>
    <dt-segmented-control-item value="four">Four long label</dt-segmented-control-item>
  </dt-segmented-control>
</div>
<!-- @code -->
<dt-segmented-control v-model="selected" spread="evenly">
  ...
</dt-segmented-control>
```

### Disabled

Add `disabled` to the group to disable all items.

```vue demo
<!-- @wrapper -->
<div class="d-w100p">
  <dt-segmented-control v-model="selected" disabled aria-label="Disabled example" :show-divider="false">
    <dt-segmented-control-item value="all">All</dt-segmented-control-item>
    <dt-segmented-control-item value="favorites">Favorites</dt-segmented-control-item>
    <dt-segmented-control-item value="recent">Recent</dt-segmented-control-item>
  </dt-segmented-control>
</div>
<!-- @code -->
<dt-segmented-control v-model="selected" disabled>
  ...
</dt-segmented-control>
```

Add `disabled` to an individual item.

<!-- @example {"id":"examples/docs/components/segmented-control/variants-disabled/individual-item"} -->

```vue demo
<!-- @wrapper -->
<div class="d-w100p">
  <dt-segmented-control v-model="selected" aria-label="Individual disabled example">
    <dt-segmented-control-item value="all">All</dt-segmented-control-item>
    <dt-segmented-control-item value="favorites" disabled>Favorites</dt-segmented-control-item>
    <dt-segmented-control-item value="recent">Recent</dt-segmented-control-item>
    <dt-segmented-control-item value="groups">Groups</dt-segmented-control-item>
  </dt-segmented-control>
</div>
```

## Sizes

```vue demo
<!-- @wrapper -->
<dt-stack gap="100" class="d-w100p">
  <dt-segmented-control v-model="selected" :size="100" aria-label="Extra small">
    <dt-segmented-control-item value="all">All</dt-segmented-control-item>
    <dt-segmented-control-item value="favorites">Favorites</dt-segmented-control-item>
    <dt-segmented-control-item value="recent">Recent</dt-segmented-control-item>
  </dt-segmented-control>
  <dt-segmented-control v-model="selected" aria-label="Small (default)">
    <dt-segmented-control-item value="all">All</dt-segmented-control-item>
    <dt-segmented-control-item value="favorites">Favorites</dt-segmented-control-item>
    <dt-segmented-control-item value="recent">Recent</dt-segmented-control-item>
  </dt-segmented-control>
  <dt-segmented-control v-model="selected" :size="300" aria-label="Medium">
    <dt-segmented-control-item value="all">All</dt-segmented-control-item>
    <dt-segmented-control-item value="favorites">Favorites</dt-segmented-control-item>
    <dt-segmented-control-item value="recent">Recent</dt-segmented-control-item>
  </dt-segmented-control>
  <dt-segmented-control v-model="selected" :size="400" aria-label="Large">
    <dt-segmented-control-item value="all">All</dt-segmented-control-item>
    <dt-segmented-control-item value="favorites">Favorites</dt-segmented-control-item>
    <dt-segmented-control-item value="recent">Recent</dt-segmented-control-item>
  </dt-segmented-control>
  <dt-segmented-control v-model="selected" :size="500" aria-label="Extra large">
    <dt-segmented-control-item value="all">All</dt-segmented-control-item>
    <dt-segmented-control-item value="favorites">Favorites</dt-segmented-control-item>
    <dt-segmented-control-item value="recent">Recent</dt-segmented-control-item>
  </dt-segmented-control>
</dt-stack>
<!-- @code -->
<dt-segmented-control v-model="selected" :size="100|200|300|400|500">
  ...
</dt-segmented-control>
```

## Slots

### Icon

Use `#startIcon` or `#endIcon` on `dt-segmented-control-item` to place an icon alongside the label. Use `#blockStartIcon` above the label or `#blockEndIcon` below it. When you combine inline and block slots, the icons and label stack vertically. Each slot provides `iconSize` to match the control's size.

```vue demo
<!-- @wrapper -->
<div class="d-w100p">
  <dt-segmented-control v-model="iconSelected" aria-label="List spacing">
    <dt-segmented-control-item value="compact">
      <template #startIcon="{ iconSize }">
        <dt-icon-list-spacing-compact :size="iconSize" />
      </template>
      Compact
    </dt-segmented-control-item>
    <dt-segmented-control-item value="regular">
      <template #startIcon="{ iconSize }">
        <dt-icon-list-spacing-regular :size="iconSize" />
      </template>
      Regular
    </dt-segmented-control-item>
    <dt-segmented-control-item value="expanded">
      <template #startIcon="{ iconSize }">
        <dt-icon-list-spacing-expanded :size="iconSize" />
      </template>
      Expanded
    </dt-segmented-control-item>
  </dt-segmented-control>
</div>
```

### Icon only

Omit the default slot text to create icon-only items, and give each one an `aria-label`.

```vue demo
<!-- @wrapper -->
<dt-stack gap="100" align="center">
  <div class="d-w-750">
    <dt-segmented-control v-model="iconOnlySelected" aria-label="Appearance mode">
      <dt-segmented-control-item value="system" aria-label="System">
        <template #startIcon="{ iconSize }">
          <dt-icon-laptop-2 :size="iconSize" />
        </template>
      </dt-segmented-control-item>
      <dt-segmented-control-item value="light" aria-label="Light">
        <template #startIcon="{ iconSize }">
          <dt-icon-sun :size="iconSize" />
        </template>
      </dt-segmented-control-item>
      <dt-segmented-control-item value="dark" aria-label="Dark">
        <template #startIcon="{ iconSize }">
          <dt-icon-moon :size="iconSize" />
        </template>
      </dt-segmented-control-item>
    </dt-segmented-control>
  </div>
  <div>
    <dt-segmented-control v-model="iconOnlySelected" aria-label="Appearance mode" class="d-d-inline-flex">
      <dt-segmented-control-item value="system" aria-label="System">
        <template #startIcon="{ iconSize }">
          <dt-icon-laptop-2 :size="iconSize" />
        </template>
      </dt-segmented-control-item>
      <dt-segmented-control-item value="light" aria-label="Light">
        <template #startIcon="{ iconSize }">
          <dt-icon-sun :size="iconSize" />
        </template>
      </dt-segmented-control-item>
      <dt-segmented-control-item value="dark" aria-label="Dark">
        <template #startIcon="{ iconSize }">
          <dt-icon-moon :size="iconSize" />
        </template>
      </dt-segmented-control-item>
    </dt-segmented-control>
  </div>
</dt-stack>
```

### Leading & trailing

Use the `#leading` and `#trailing` slots on `dt-segmented-control-item` to render content alongside labels, such as badges or count indicators.

```vue demo
<dt-segmented-control v-model="trailingSelected" aria-label="Fruit counts">
  <dt-segmented-control-item value="apples" trailingClass="d-pie-100">
    Apples
    <template #trailing>
      <dt-badge kind="counter" variant="count">24</dt-badge>
    </template>
  </dt-segmented-control-item>
  <dt-segmented-control-item value="oranges" trailingClass="d-pie-100">
    Oranges
    <template #trailing>
      <dt-badge kind="counter" variant="count">8</dt-badge>
    </template>
  </dt-segmented-control-item>
  <dt-segmented-control-item value="bananas" trailingClass="d-pie-100">
    Bananas
    <template #trailing>
      <dt-badge kind="counter" variant="count">15</dt-badge>
    </template>
  </dt-segmented-control-item>
</dt-segmented-control>
```

## Orientation

Set `orientation="vertical"` to stack items vertically.

```vue demo
<dt-stack direction="row" gap="200" align="start">
  <div class="d-w-250">
    <dt-segmented-control v-model="selected" orientation="vertical" aria-label="Vertical example">
      <dt-segmented-control-item value="all">
        System
        <template #startIcon="{ iconSize }">
          <dt-icon-laptop-2 :size="iconSize" />
        </template>
      </dt-segmented-control-item>
      <dt-segmented-control-item value="favorites">
        Light
        <template #startIcon="{ iconSize }">
          <dt-icon-sun :size="iconSize" />
        </template>
      </dt-segmented-control-item>
      <dt-segmented-control-item value="recent">
        Dark
        <template #startIcon="{ iconSize }">
          <dt-icon-moon :size="iconSize" />
        </template>
      </dt-segmented-control-item>
    </dt-segmented-control>
  </div>
  <dt-segmented-control v-model="iconOnlySelected" aria-label="Appearance mode" orientation="vertical">
    <dt-segmented-control-item value="system" aria-label="System">
      <template #startIcon="{ iconSize }">
        <dt-icon-laptop-2 :size="iconSize" />
      </template>
    </dt-segmented-control-item>
    <dt-segmented-control-item value="light" aria-label="Light">
      <template #startIcon="{ iconSize }">
        <dt-icon-sun :size="iconSize" />
      </template>
    </dt-segmented-control-item>
    <dt-segmented-control-item value="dark" aria-label="Dark">
      <template #startIcon="{ iconSize }">
        <dt-icon-moon :size="iconSize" />
      </template>
    </dt-segmented-control-item>
  </dt-segmented-control>
</dt-stack>
<!-- @code -->
<dt-segmented-control v-model="selected" orientation="vertical">
  ...
</dt-segmented-control>
```

## Overflow

By default, a segmented control doesn't handle items that don't fit: its labels run into each other and past its border. Set `overflow="menu"` to move the items that don't fit into a More menu at the end of the row (or column), as <dt-link to="tabs.html#more-menu">Tabs</dt-link> does. Leave `overflow` (and `max-visible`) unset and the control works as it always has.

```vue demo
<dt-box inline-size="500">
  <dt-segmented-control v-model="overflowSelected" overflow="menu" aria-label="Contacts filter">
    <dt-segmented-control-item value="all">All</dt-segmented-control-item>
    <dt-segmented-control-item value="favorites">Favorites</dt-segmented-control-item>
    <dt-segmented-control-item value="recent">Recent</dt-segmented-control-item>
    <dt-segmented-control-item value="groups">Groups</dt-segmented-control-item>
    <dt-segmented-control-item value="shared">Shared with me</dt-segmented-control-item>
    <dt-segmented-control-item value="archived">Archived</dt-segmented-control-item>
  </dt-segmented-control>
</dt-box>
<!-- @code -->
<dt-segmented-control v-model="selected" overflow="menu" aria-label="Contacts filter">
  <dt-segmented-control-item value="all">All</dt-segmented-control-item>
  <dt-segmented-control-item value="favorites">Favorites</dt-segmented-control-item>
  <dt-segmented-control-item value="recent">Recent</dt-segmented-control-item>
  <dt-segmented-control-item value="groups">Groups</dt-segmented-control-item>
  <dt-segmented-control-item value="shared">Shared with me</dt-segmented-control-item>
  <dt-segmented-control-item value="archived">Archived</dt-segmented-control-item>
</dt-segmented-control>
```

- The items that fit stay in the row, in written order. The rest are in the menu.
- The selected item always stays in the row. One picked from the menu joins the row in written order, and focus moves to it. Select another item and it goes back to the menu, once focus leaves the control: while you're still in it, the row holds still.
- In a row, the control takes its parent's width. Give it a parent with a width (a parent that sizes itself to its content gives it none).
- In a row, More is a chevron pointing down. In a column, it's "More" with a chevron pointing toward the menu, at the inline end (aka right; mirrored in right to left). Its accessible name is "More, N options", and its tooltip "More options", above More or below it when there's no room above. Set `overflow-tooltip` for other tooltip text.
- Every item needs a text name for its menu row: visible text, or for an icon-only item its `aria-label`. A menu row shows the item's icon and its text.
- In a column (`orientation="vertical"`), give the control a set height: More moves into place at the end of the column when the items don't fit. Or cap the column with [`max-visible`](#maximum-visible-items).
- Only the More menu is offered: the control doesn't scroll or wrap.

### Maximum visible items

Set `max-visible` to cap how many items show before More. It turns on the More menu by itself, so `overflow="menu"` isn't needed with it. It's most useful in a column: a column with no set height never runs out of room, so without a cap it never shows More.

```vue demo
<dt-segmented-control
  v-model="maxVisibleSelected"
  :max-visible="4"
  orientation="vertical"
  aria-label="Contacts filter"
>
  <dt-segmented-control-item value="all">All</dt-segmented-control-item>
  <dt-segmented-control-item value="favorites">Favorites</dt-segmented-control-item>
  <dt-segmented-control-item value="recent">Recent</dt-segmented-control-item>
  <dt-segmented-control-item value="groups">Groups</dt-segmented-control-item>
  <dt-segmented-control-item value="shared">Shared with me</dt-segmented-control-item>
  <dt-segmented-control-item value="team">Team</dt-segmented-control-item>
  <dt-segmented-control-item value="blocked">Blocked</dt-segmented-control-item>
  <dt-segmented-control-item value="archived">Archived</dt-segmented-control-item>
</dt-segmented-control>
<!-- @code -->
<dt-segmented-control
  v-model="selected"
  :max-visible="4"
  orientation="vertical"
  aria-label="Contacts filter"
>
  <dt-segmented-control-item value="all">All</dt-segmented-control-item>
  <dt-segmented-control-item value="favorites">Favorites</dt-segmented-control-item>
  <dt-segmented-control-item value="recent">Recent</dt-segmented-control-item>
  <dt-segmented-control-item value="groups">Groups</dt-segmented-control-item>
  <dt-segmented-control-item value="shared">Shared with me</dt-segmented-control-item>
  <dt-segmented-control-item value="team">Team</dt-segmented-control-item>
  <dt-segmented-control-item value="blocked">Blocked</dt-segmented-control-item>
  <dt-segmented-control-item value="archived">Archived</dt-segmented-control-item>
</dt-segmented-control>
```

- `max-visible` is a whole number, at least 1. It counts items, not More.
- The selected item counts inside the cap. When it's past the cap, it takes the last place in the row (or column): a cap of 4 never shows 5.
- Room still applies: a row shows the smaller of the cap and what fits, and so does a column with a set height.
- With `:max-visible="1"`, only the selected item (else the first) and More show. A <dt-link to="select-menu.html">Select menu</dt-link> usually fits that space better.

### Keyboard with overflow

With `overflow="menu"` or `max-visible`, the keyboard works as it does in Tabs with a More menu, except on More in a column, where the arrow toward its chevron opens the menu:

| Key | Where | What it does |
| --- | --- | --- |
| Arrow keys along the control | Items | Move between the items in the row (or column), then to More: past the last item, or before the first, focus goes to More. Disabled items are skipped. |
| `Home` | Items, More | Moves to the first item in the row. |
| `End` | Items, More | Moves to More, or stays there. When every item fits and More is hidden, moves to the last item. |
| `Tab` | Items | Moves to More, after the items. |
| `Right` | More, in a row | Moves to the first item in the row. |
| `Left` | More, in a row | Moves to the last item in the row. |
| `Down` | More, in a column | Moves to the first item in the column. |
| `Up` | More, in a column | Moves to the last item in the column. |
| `Enter`, `Space` | More | Opens the menu on its first row. |
| `Down` | More, in a row | Opens the menu on its first row. |
| `Up` | More, in a row | Opens the menu on its last row. |
| `Right` (`Left` in right to left) | More, in a column | Opens the menu on its first row, toward More's chevron. |
| `Up`, `Down`, `Home`, `End` | Menu | Move between rows. |
| `Enter`, `Space` | Menu row | Selects the item, closes the menu and focuses the item in the row. |
| `Escape` | Menu | Closes the menu and focuses More. |
| `Tab` | Menu | Closes the menu and moves on. |

Arrow keys between the items move in written order, right to left too. In a column, the arrow that opens the menu follows More's chevron: `Right`, or `Left` in right to left. With `activation-mode="auto"` (the default), arrow keys select as they move, and an arrow or `End` onto More selects nothing.

### When even one item doesn't fit

The selected item keeps its whole label beside More. When the control is too narrow for even those two, it overflows its container. Avoid that state; for a very narrow container, use one of these instead:

- **Stack the items** with `orientation="vertical"`.
- **Icon-only items**, when every item has a clear icon (each with an `aria-label`).
- **A <dt-link to="select-menu.html">Select menu</dt-link>** showing the current value, when there's no room for the options side by side.

## Advanced usages

### Manual activation mode

By default, items select immediately on focus via arrow keys, following the <a class="d-link" href="https://www.w3.org/WAI/ARIA/apg/patterns/radio/" target="_blank">WAI-ARIA Radio Group pattern</a>. Set `activation-mode="manual"` to require an explicit `Enter` or `Space` keypress after focusing an item.

```vue demo
<dt-segmented-control v-model="selected" activation-mode="manual" aria-label="Manual activation">
  <dt-segmented-control-item value="all">All</dt-segmented-control-item>
  <dt-segmented-control-item value="favorites">Favorites</dt-segmented-control-item>
  <dt-segmented-control-item value="recent">Recent</dt-segmented-control-item>
</dt-segmented-control>
<!-- @code -->
<dt-segmented-control v-model="selected" activation-mode="manual">
  ...
</dt-segmented-control>
```

## Accessibility

The segmented control implements the <a class="d-link" href="https://www.w3.org/WAI/ARIA/apg/patterns/radio/" target="_blank">WAI-ARIA Radio Group pattern</a> with roving tabindex for keyboard navigation.

<component-accessible-table component-name="segmented-control" />

<script setup>
import {
  DtIconListSpacingCompact,
  DtIconListSpacingRegular,
  DtIconListSpacingExpanded,
  DtIconLaptop2,
  DtIconSun,
  DtIconMoon,
} from '@dialpad/dialtone-icons/vue';
import { ref } from 'vue';

const selected = ref('all');
const spreadSelected = ref('1');
const iconSelected = ref('compact');
const iconOnlySelected = ref('system');
const trailingSelected = ref('apples');
const overflowSelected = ref('all');
const maxVisibleSelected = ref('all');
</script>

## Vue API

### Segmented control

<component-vue-api component-name="segmentedcontrol" :also-import="['segmentedcontrolitem']" />

### Segmented control item

<component-vue-api component-name="segmentedcontrolitem" :show-import="false" />

## Classes

<component-class-table component-name="segmented-control" />
