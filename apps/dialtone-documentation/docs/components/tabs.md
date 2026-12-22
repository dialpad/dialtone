---
title: Tabs
status: ready
thumb: true
description: Navigation for switching between related panels on one page.
storybook: https://dialtone.dialpad.com/vue/?path=/story/components-tabs--default
figma_url: https://www.figma.com/design/W58r5BkO8qTw3vem9YieJd/DT9-Component-Library--Rebrand-2025-?node-id=2129-4760
keywords: ["tab panel", "tab navigation", "d-tabs", "DtTabGroup", "dt-tab-group", "DtTab", "dt-tab", "DtTabPanel", "dt-tab-panel", "tabbar", "DtTabOverflow", "dt-tab-overflow", "overflow", "more tabs", "scrollable tabs", "too many tabs", "scroll arrows"]
combinator: DtTabGroup
---

## Variants

### Default

```vue demo
<div class="d-w100p">
  <example-tabs />
</div>
<!-- @code -->
<dt-tab-group aria-label="Label Example Group">
  <template #tabs>
    <dt-tab id="1" panel-id="2" selected>First tab</dt-tab>
    <dt-tab id="3" panel-id="4">Second tab</dt-tab>
    <dt-tab id="5" panel-id="6">Third tab</dt-tab>
  </template>
</dt-tab-group>
```

### Borderless

Remove the bottom border of any tablist.

```vue demo
<div class="d-w100p">
  <example-tabs borderless />
</div>
<!-- @code -->
<dt-tab-group aria-label="Label Example Group" borderless>
  ...
</dt-tab-group>
```

### Muted

All tabs render as muted buttons. The selected tab is distinguished with active styling.

```vue demo
<div class="d-w100p">
  <example-tabs kind="muted" />
</div>
<!-- @code -->
<dt-tab-group aria-label="Label Example Group" kind="muted">
  <template #tabs>
    <dt-tab id="1" panel-id="2" selected>First tab</dt-tab>
    <dt-tab id="3" panel-id="4">Second tab</dt-tab>
    <dt-tab id="5" panel-id="6">Third tab</dt-tab>
  </template>
</dt-tab-group>
```

### Outlined

The selected tab renders with an outlined border instead of a filled style.

```vue demo
<div class="d-w100p">
  <example-tabs outlined />
</div>
<!-- @code -->
<dt-tab-group aria-label="Label Example Group" outlined>
  <template #tabs>
    <dt-tab id="1" panel-id="2" selected>First tab</dt-tab>
    <dt-tab id="3" panel-id="4">Second tab</dt-tab>
    <dt-tab id="5" panel-id="6">Third tab</dt-tab>
  </template>
</dt-tab-group>
```

### Muted outlined

Combines muted kind with outlined selected state.

```vue demo
<div class="d-w100p">
  <example-tabs kind="muted" outlined />
</div>
<!-- @code -->
<dt-tab-group aria-label="Label Example Group" kind="muted" outlined>
  <template #tabs>
    <dt-tab id="1" panel-id="2" selected>First tab</dt-tab>
    <dt-tab id="3" panel-id="4">Second tab</dt-tab>
    <dt-tab id="5" panel-id="6">Third tab</dt-tab>
  </template>
</dt-tab-group>
```

### Disabled

Add `disabled` to a specific tab.

```vue demo
<dt-tab-group aria-label="Label Example Group">
  <template #tabs>
    <dt-tab id="1" panel-id="2" selected>First tab</dt-tab>
    <dt-tab id="3" panel-id="4">Second tab</dt-tab>
    <dt-tab id="5" panel-id="6">Third tab</dt-tab>
    <dt-tab id="7" panel-id="8" disabled>Fourth tab</dt-tab>
  </template>
</dt-tab-group>
```

Add `disabled` to the tab group to disable all.

<!-- @example {"key":"interactive"} -->

```vue demo
<example-tabs disabled />
<!-- @code -->
<dt-tab-group aria-label="Label Example Group" disabled>
  <template #tabs>
    <dt-tab id="1" panel-id="2" selected>First tab</dt-tab>
    <dt-tab id="3" panel-id="4">Second tab</dt-tab>
    <dt-tab id="5" panel-id="6">Third tab</dt-tab>
  </template>
</dt-tab-group>
```

### Inverted

> [!WARNING] Deprecated
> The `inverted` prop has been deprecated. Use the [v-dt-mode directive](mode-island.html#inverting) instead.

In place of the `inverted` prop, use the [v-dt-mode directive](mode-island.html#inverting) on the component element.

```vue demo
<div class="d-p-100 d-bgc-contrast d-w100p">
  <div v-dt-mode:invert class="d-p-200 d-bar-400">
    <example-tabs />
  </div>
</div>
<!-- @code -->
<dt-tab-group aria-label="Label Example Group" v-dt-mode:invert>
  <template #tabs>
    <dt-tab id="1" panel-id="2" selected>First tab</dt-tab>
    <dt-tab id="3" panel-id="4">Second tab</dt-tab>
  </template>
</dt-tab-group>
```

## Spread

Control how tabs distribute available horizontal space within the tab list. It only applies to horizontal tabs, and has no effect with `orientation="vertical"`.

### Grow

Tabs expand proportionally to fill the container. Longer labels receive more space.

```vue demo
<!-- @wrapper -->
<div class="d-w100p">
  <dt-tab-group aria-label="Label Example Group" spread="grow">
    <template #tabs>
      <dt-tab id="sg1" panel-id="sg2" selected>Tab 1</dt-tab>
      <dt-tab id="sg3" panel-id="sg4">Tab the second</dt-tab>
      <dt-tab id="sg5" panel-id="sg6">Tab the third</dt-tab>
    </template>
  </dt-tab-group>
</div>
```

### Equal

All tabs share the same width, regardless of label length.

```vue demo
<!-- @wrapper -->
<div class="d-w-800">
  <dt-tab-group aria-label="Label Example Group" spread="equal">
    <template #tabs>
      <dt-tab id="se1" panel-id="se2" selected>Tab 1</dt-tab>
      <dt-tab id="se3" panel-id="se4">Tab the second</dt-tab>
      <dt-tab id="se5" panel-id="se6">Tab the third</dt-tab>
    </template>
  </dt-tab-group>
</div>
```

## Sizes

```vue demo
<dt-stack gap="200" class="d-w100p">
  <dt-tab-group aria-label="Label Example Group" :size="100">
    <template #tabs>
      <dt-tab id="1" panel-id="2" selected>
        First
      </dt-tab>
      <dt-tab id="3" panel-id="4">
        Second
      </dt-tab>
      <dt-tab id="5" panel-id="6">
        Third
      </dt-tab>
    </template>
  </dt-tab-group>
  <dt-tab-group aria-label="Label Example Group" :size="200">
    <template #tabs>
      <dt-tab id="1" panel-id="2" selected>
        First
      </dt-tab>
      <dt-tab id="3" panel-id="4">
        Second
      </dt-tab>
      <dt-tab id="5" panel-id="6">
        Third
      </dt-tab>
    </template>
  </dt-tab-group>
  <dt-tab-group aria-label="Label Example Group">
    <template #tabs>
      <dt-tab id="1" panel-id="2" selected>
        First
      </dt-tab>
      <dt-tab id="3" panel-id="4">
        Second
      </dt-tab>
      <dt-tab id="5" panel-id="6">
        Third
      </dt-tab>
    </template>
  </dt-tab-group>
  <dt-tab-group aria-label="Label Example Group" :size="400">
    <template #tabs>
      <dt-tab id="1" panel-id="2" selected>
        First
      </dt-tab>
      <dt-tab id="3" panel-id="4">
        Second
      </dt-tab>
      <dt-tab id="5" panel-id="6">
        Third
      </dt-tab>
    </template>
  </dt-tab-group>
  <dt-tab-group aria-label="Label Example Group" :size="500">
    <template #tabs>
      <dt-tab id="1" panel-id="2" selected>
        First
      </dt-tab>
      <dt-tab id="3" panel-id="4">
        Second
      </dt-tab>
      <dt-tab id="5" panel-id="6">
        Third
      </dt-tab>
    </template>
  </dt-tab-group>
</dt-stack>
<!-- @code -->
<dt-tab-group aria-label="Label Example Group" :size="100|200|300|400|500">
  ...
</dt-tab-group>
```

## Slots

### Icon

Use `#startIcon` or `#endIcon` on `dt-tab` to place an icon alongside the label. Use `#blockStartIcon` above the label or `#blockEndIcon` below it. When you combine inline and block slots, the icons and label stack vertically. Each slot provides `iconSize` to match the tab's size.

> [!WARNING] Deprecated
> The `#icon` slot has been deprecated. Use `#startIcon` or `#endIcon` instead.

```vue demo
<!-- @wrapper -->
<div class="d-w100p">
  <dt-tab-group aria-label="Label Example Group">
    <template #tabs>
      <dt-tab id="1" panel-id="2" selected>
        First
        <template #startIcon="{ iconSize }">
          <dt-icon-box-select :size="iconSize" />
        </template>
      </dt-tab>
      <dt-tab id="3" panel-id="4">
        Second
        <template #startIcon="{ iconSize }">
          <dt-icon-box-select :size="iconSize" />
        </template>
        <template #endIcon="{ iconSize }">
          <dt-icon-box-select :size="iconSize" />
        </template>
      </dt-tab>
      <dt-tab id="5" panel-id="6">
        Third
        <template #endIcon="{ iconSize }">
          <dt-icon-box-select :size="iconSize" />
        </template>
      </dt-tab>
    </template>
  </dt-tab-group>
</div>
```

### Block icons

This example places the Overview icon above its label and the Activity icon below its label.

```vue demo
<!-- @wrapper -->
<div class="d-w100p">
  <dt-tab-group aria-label="Vertical icon placement">
    <template #tabs>
      <dt-tab id="vertical-icon-overview-tab" panel-id="vertical-icon-overview-panel" selected>
        Overview
        <template #blockStartIcon="{ iconSize }">
          <dt-icon-box-select :size="iconSize" />
        </template>
      </dt-tab>
      <dt-tab id="vertical-icon-activity-tab" panel-id="vertical-icon-activity-panel">
        Activity
        <template #blockEndIcon="{ iconSize }">
          <dt-icon-inbox :size="iconSize" />
        </template>
      </dt-tab>
    </template>
    <dt-tab-panel id="vertical-icon-overview-panel" tab-id="vertical-icon-overview-tab">
      Overview content
    </dt-tab-panel>
    <dt-tab-panel id="vertical-icon-activity-panel" tab-id="vertical-icon-activity-tab">
      Activity content
    </dt-tab-panel>
  </dt-tab-group>
</div>
```

### Leading & trailing

Use the `#leading` and `#trailing` slots on `dt-tab` to render content like badges or count indicators alongside tab labels. Use `leading-class` and `trailing-class` to adjust padding.

```vue demo
<!-- @wrapper -->
<div class="d-w100p">
  <dt-tab-group aria-label="Label Example Group">
    <template #tabs>
      <dt-tab id="lt1" panel-id="lt2" selected trailing-class="d-pie-100">
        Inbox
        <template #trailing>
          <dt-badge kind="count" type="bulletin" text="9" />
        </template>
      </dt-tab>
      <dt-tab id="lt3" panel-id="lt4" trailing-class="d-pie-100">
        Archive
        <template #trailing>
          <dt-badge kind="count" text="99+" />
        </template>
      </dt-tab>
      <dt-tab id="lt5" panel-id="lt6">
        Drafts
      </dt-tab>
    </template>
  </dt-tab-group>
</div>
```

## Orientation

Set `orientation="vertical"` to stack tabs vertically alongside the panel.

```vue demo
<example-tabs orientation="vertical" />
<!-- @code -->
<dt-tab-group aria-label="Label Example Group" orientation="vertical">
  <template #tabs>
    <dt-tab id="1" panel-id="2" selected>First tab</dt-tab>
    <dt-tab id="3" panel-id="4">Second tab</dt-tab>
    <dt-tab id="5" panel-id="6">Third tab</dt-tab>
  </template>
</dt-tab-group>
```

## Navigation

For tabs that switch pages or routes, set `navigation`. The group becomes a `<nav>` of links: give each tab `to` or `href`, and no `panel-id`. Set `selected` to the current page's tab `id` from your route. The current tab gets `aria-current="page"`, and the indicator slides when `selected` changes. Use panels (the default) when the tabs switch content in place on one page.

```vue code-only
<dt-tab-group navigation aria-label="Contacts" :selected="$route.name">
  <template #tabs>
    <dt-tab id="contacts-all" :to="{ name: 'contacts-all' }">All</dt-tab>
    <dt-tab id="contacts-company" :to="{ name: 'contacts-company' }">Company</dt-tab>
    <dt-tab id="contacts-shared" :to="{ name: 'contacts-shared' }">Shared</dt-tab>
  </template>
</dt-tab-group>
```

The keyboard works as it does for tabs: one Tab stop leads into the strip, the arrow keys move between links, and `Enter` follows the focused link. `overflow` and `max-visible` work the same. A click follows the link and emits no `change` or `before-change`. Guard navigation in your router.

## Overflow

When the tabs don't fit their container, `overflow` sets what happens. Unset, the group wraps (`wrap`): tabs wrap onto more rows, or onto one row with `spread`, and a vertical column grows. With [`max-visible`](#maximum-visible-tabs) set, unset means `menu`. Set `scroll` or `menu` to keep one row.

Choose `scroll` first. Every tab stays in the tablist, so arrow keys, screen readers and the selected tab work as they do without overflow. The W3C ARIA Authoring Practices task force names horizontal scrolling the preferred solution with ARIA 1.2, and a More menu the most complex one for accessibility ([w3c/aria-practices #2438](https://github.com/w3c/aria-practices/issues/2438)). Keep `menu` for view switchers with many destinations, where the row has to stay short. Leave `overflow` unset (`wrap`) when a second row of tabs is acceptable. In a vertical column, prefer `scroll`.

Both modes need a parent that sets the group's width (for a column, its height; with `menu`, a `max-visible` cap can stand in for the height, but `scroll` still needs it). The examples below sit in a 384px box. Try every setting in Storybook's [Overflow Playground](https://dialtone.dialpad.com/vue/?path=/story/components-tabs--overflow-playground).

### Scroll

One row that scrolls. Fades at the edges show there's more, and the selected tab scrolls into view.

```vue demo
<dt-box inline-size="600">
  <dt-tab-group aria-label="Workspace views" overflow="scroll" selected="scroll-panel-8">
    <template #tabs>
      <dt-tab
        v-for="(view, i) in overflowViews"
        :id="`scroll-tab-${i}`"
        :key="view"
        :panel-id="`scroll-panel-${i}`"
      >
        {{ view }}
      </dt-tab>
    </template>
    <dt-box border-width="200" border-color="subtle" padding-block="800" padding-inline="200" class="d-bas-dashed">
      <dt-tab-panel
        v-for="(view, i) in overflowViews"
        :id="`scroll-panel-${i}`"
        :key="view"
        :tab-id="`scroll-tab-${i}`"
      >
        <dt-text as="p" variant="code-xs" tone="muted" align="center">
          <strong>{{ view }}</strong> tab content panel
        </dt-text>
      </dt-tab-panel>
    </dt-box>
  </dt-tab-group>
</dt-box>
<!-- @code -->
<script setup>
import { DtBox, DtTab, DtTabGroup, DtTabPanel, DtText } from '@dialpad/dialtone/vue';

const views = ['Overview', 'Activity', 'Reports', 'Recordings', 'Analytics', 'Billing', 'Settings', 'Integrations', 'Members', 'Audit log'];
</script>

<template>
  <dt-box inline-size="600">
    <dt-tab-group aria-label="Workspace views" overflow="scroll" selected="panel-8">
      <template #tabs>
        <dt-tab v-for="(view, i) in views" :id="`tab-${i}`" :key="view" :panel-id="`panel-${i}`">
          {{ view }}
        </dt-tab>
      </template>
      <dt-tab-panel v-for="(view, i) in views" :id="`panel-${i}`" :key="view" :tab-id="`tab-${i}`">
        <dt-text as="p">{{ view }}</dt-text>
      </dt-tab-panel>
    </dt-tab-group>
  </dt-box>
</template>
```

Add `show-overflow-arrows` for previous and next buttons at the ends of the row, or, with `orientation="vertical"`, at the top and bottom of the column. The buttons replace the scrollbar, and each one shows only while there's more to scroll in its direction. They aren't Tab stops: the arrow keys already reach every tab.

<!-- @example {"key":"arrows"} -->
```vue demo
<dt-stack gap="500">
  <dt-box inline-size="600">
    <dt-tab-group aria-label="Workspace views" overflow="scroll" show-overflow-arrows selected="arrows-panel-4">
      <template #tabs>
        <dt-tab v-for="(view, i) in overflowViews" :id="`arrows-tab-${i}`" :key="view" :panel-id="`arrows-panel-${i}`">
          {{ view }}
        </dt-tab>
      </template>
      <dt-box border-width="200" border-color="subtle" padding-block="800" padding-inline="200" class="d-bas-dashed">
        <dt-tab-panel v-for="(view, i) in overflowViews" :id="`arrows-panel-${i}`" :key="view" :tab-id="`arrows-tab-${i}`">
          <dt-text as="p" variant="code-xs" tone="muted" align="center">
            <strong>{{ view }}</strong> tab content panel
          </dt-text>
        </dt-tab-panel>
      </dt-box>
    </dt-tab-group>
  </dt-box>
  <dt-box block-size="500" inline-size="100p">
    <dt-tab-group
      aria-label="Settings sections"
      orientation="vertical"
      overflow="scroll"
      show-overflow-arrows
      selected="arrows-column-panel-4"
      class="d-h100p"
    >
      <template #tabs>
        <dt-tab v-for="(view, i) in overflowViews" :id="`arrows-column-tab-${i}`" :key="view" :panel-id="`arrows-column-panel-${i}`">
          {{ view }}
        </dt-tab>
      </template>
      <dt-box border-width="200" border-color="subtle" inline-size="100p" padding-block="800" padding-inline="200" class="d-bas-dashed">
        <dt-tab-panel v-for="(view, i) in overflowViews" :id="`arrows-column-panel-${i}`" :key="view" :tab-id="`arrows-column-tab-${i}`">
          <dt-text as="p" variant="code-xs" tone="muted" align="center">
            <strong>{{ view }}</strong> tab content panel
          </dt-text>
        </dt-tab-panel>
      </dt-box>
    </dt-tab-group>
  </dt-box>
</dt-stack>
<!-- @code -->
<script setup>
import { DtBox, DtStack, DtTab, DtTabGroup, DtTabPanel, DtText } from '@dialpad/dialtone/vue';

const views = ['Overview', 'Activity', 'Reports', 'Recordings', 'Analytics', 'Billing', 'Settings', 'Integrations', 'Members', 'Audit log'];
</script>

<template>
  <dt-stack gap="500">
    <dt-box inline-size="600">
      <dt-tab-group aria-label="Workspace views" overflow="scroll" show-overflow-arrows selected="panel-4">
        <template #tabs>
          <dt-tab v-for="(view, i) in views" :id="`tab-${i}`" :key="view" :panel-id="`panel-${i}`">
            {{ view }}
          </dt-tab>
        </template>
        <dt-tab-panel v-for="(view, i) in views" :id="`panel-${i}`" :key="view" :tab-id="`tab-${i}`">
          <dt-text as="p">{{ view }}</dt-text>
        </dt-tab-panel>
      </dt-tab-group>
    </dt-box>
    <dt-box block-size="500">
      <dt-tab-group
        aria-label="Settings sections"
        orientation="vertical"
        overflow="scroll"
        show-overflow-arrows
        selected="column-panel-4"
        class="d-h100p"
      >
        <template #tabs>
          <dt-tab v-for="(view, i) in views" :id="`column-tab-${i}`" :key="view" :panel-id="`column-panel-${i}`">
            {{ view }}
          </dt-tab>
        </template>
        <dt-tab-panel v-for="(view, i) in views" :id="`column-panel-${i}`" :key="view" :tab-id="`column-tab-${i}`">
          <dt-text as="p">{{ view }}</dt-text>
        </dt-tab-panel>
      </dt-tab-group>
    </dt-box>
  </dt-stack>
</template>
```

### More menu

The tabs that fit stay in the row, in order; the rest go into a More menu at its end. A selected tab that doesn't fit in order is pinned last in the row. Too narrow for any tab beside it, More shows alone, with the selected tab's icon and label, and its menu lists every tab.

```vue demo
<dt-box inline-size="600">
  <dt-tab-group aria-label="Workspace views" overflow="menu" selected="menu-panel-8">
    <template #tabs>
      <dt-tab
        v-for="(view, i) in overflowViews"
        :id="`menu-tab-${i}`"
        :key="view"
        :panel-id="`menu-panel-${i}`"
      >
        {{ view }}
      </dt-tab>
    </template>
    <dt-box border-width="200" border-color="subtle" padding-block="800" padding-inline="200" class="d-bas-dashed">
      <dt-tab-panel
        v-for="(view, i) in overflowViews"
        :id="`menu-panel-${i}`"
        :key="view"
        :tab-id="`menu-tab-${i}`"
      >
        <dt-text as="p" variant="code-xs" tone="muted" align="center">
          <strong>{{ view }}</strong> tab content panel
        </dt-text>
      </dt-tab-panel>
    </dt-box>
  </dt-tab-group>
</dt-box>
<!-- @code -->
<script setup>
import { DtBox, DtTab, DtTabGroup, DtTabPanel, DtText } from '@dialpad/dialtone/vue';

const views = ['Overview', 'Activity', 'Reports', 'Recordings', 'Analytics', 'Billing', 'Settings', 'Integrations', 'Members', 'Audit log'];
</script>

<template>
  <dt-box inline-size="600">
    <dt-tab-group aria-label="Workspace views" overflow="menu" selected="panel-8">
      <template #tabs>
        <dt-tab v-for="(view, i) in views" :id="`tab-${i}`" :key="view" :panel-id="`panel-${i}`">
          {{ view }}
        </dt-tab>
      </template>
      <dt-tab-panel v-for="(view, i) in views" :id="`panel-${i}`" :key="view" :tab-id="`tab-${i}`">
        <dt-text as="p">{{ view }}</dt-text>
      </dt-tab-panel>
    </dt-tab-group>
  </dt-box>
</template>
```

`overflow-menu-props` sets how the menu looks and where it opens: DtDropdown's `maxHeight`, `maxWidth`, `placement`, `fallbackPlacements`, `padding`, `listClass`, `transition` and `scrollbar`, and `appendTo` (see [Things to know](#things-to-know)). The group owns the rest.

### Maximum visible tabs

Set `max-visible` to cap how many tabs show before More, even when more would fit. It turns on the More menu by itself, so `overflow="menu"` isn't needed with it. Here the box has room for three tabs, and two show: the second is the selected one, taking the last place.

```vue demo
<dt-box inline-size="600">
  <dt-tab-group aria-label="Workspace views" :max-visible="2" selected="capped-panel-8">
    <template #tabs>
      <dt-tab
        v-for="(view, i) in overflowViews"
        :id="`capped-tab-${i}`"
        :key="view"
        :panel-id="`capped-panel-${i}`"
      >
        {{ view }}
      </dt-tab>
    </template>
    <dt-box border-width="200" border-color="subtle" padding-block="800" padding-inline="200" class="d-bas-dashed">
      <dt-tab-panel
        v-for="(view, i) in overflowViews"
        :id="`capped-panel-${i}`"
        :key="view"
        :tab-id="`capped-tab-${i}`"
      >
        <dt-text as="p" variant="code-xs" tone="muted" align="center">
          <strong>{{ view }}</strong> tab content panel
        </dt-text>
      </dt-tab-panel>
    </dt-box>
  </dt-tab-group>
</dt-box>
<!-- @code -->
<script setup>
import { DtBox, DtTab, DtTabGroup, DtTabPanel, DtText } from '@dialpad/dialtone/vue';

const views = ['Overview', 'Activity', 'Reports', 'Recordings', 'Analytics', 'Billing', 'Settings', 'Integrations', 'Members', 'Audit log'];
</script>

<template>
  <dt-box inline-size="600">
    <dt-tab-group aria-label="Workspace views" :max-visible="2" selected="panel-8">
      <template #tabs>
        <dt-tab v-for="(view, i) in views" :id="`tab-${i}`" :key="view" :panel-id="`panel-${i}`">
          {{ view }}
        </dt-tab>
      </template>
      <dt-tab-panel v-for="(view, i) in views" :id="`panel-${i}`" :key="view" :tab-id="`tab-${i}`">
        <dt-text as="p">{{ view }}</dt-text>
      </dt-tab-panel>
    </dt-tab-group>
  </dt-box>
</template>
```

- `max-visible` is a whole number, at least 1. It counts tabs, not More.
- The selected tab counts inside the cap. When it's past the cap, it takes the last place in the row (or column): a cap of 4 never shows 5.
- Room still applies: the row shows the smaller of the cap and what fits, and so does a column with a set height. A column with no set height shows up to the cap: the cap alone decides.
- An explicit `overflow="wrap"` or `overflow="scroll"` wins: the group ignores `max-visible`, with a warning in development.

### Long menu

A menu with more tabs than fit shows the [Dialtone scrollbar](/components/dropdown.md#with-the-dialtone-scrollbar) by default, so people can see there are more tabs to scroll to; `:overflow-menu-props="{ scrollbar: false }"` keeps the native one, and an app that turns the dropdown scrollbar off with `DROPDOWN_SCROLLBAR_DEFAULT_KEY` turns it off here too. It needs the scrollbar directive and its stylesheet, set up as on the [Scrollbar page](/components/scrollbar.md#usage); without them the menu keeps the native scrollbar.

When More shows alone, the menu opens on the selected tab's row: that row is scrolled into view and has focus, whether you click or use the keyboard, so the arrow keys continue from it. `Up` still opens on the last row. When tabs show beside More, the selected tab is one of them, and the menu opens as any dropdown does (`Enter`, `Space` and `Down` focus its first row).

```vue demo
<dt-box inline-size="400">
  <dt-tab-group aria-label="Channels" overflow="menu" selected="channel-panel-0">
    <template #tabs>
      <dt-tab
        v-for="(channel, i) in overflowChannels"
        :id="`channel-tab-${i}`"
        :key="channel"
        :panel-id="`channel-panel-${i}`"
      >
        {{ channel }}
      </dt-tab>
    </template>
    <dt-box border-width="200" border-color="subtle" padding-block="800" padding-inline="200" class="d-bas-dashed">
      <dt-tab-panel
        v-for="(channel, i) in overflowChannels"
        :id="`channel-panel-${i}`"
        :key="channel"
        :tab-id="`channel-tab-${i}`"
      >
        <dt-text as="p" variant="code-xs" tone="muted" align="center">
          <strong>{{ channel }}</strong> tab content panel
        </dt-text>
      </dt-tab-panel>
    </dt-box>
  </dt-tab-group>
</dt-box>
<!-- @code -->
<script setup>
import { DtBox, DtTab, DtTabGroup, DtTabPanel, DtText } from '@dialpad/dialtone/vue';

const channels = Array.from({ length: 30 }, (_, i) => `Channel ${i + 1}`);
</script>

<template>
  <dt-box inline-size="400">
    <dt-tab-group aria-label="Channels" overflow="menu" selected="panel-0">
      <template #tabs>
        <dt-tab v-for="(channel, i) in channels" :id="`tab-${i}`" :key="channel" :panel-id="`panel-${i}`">
          {{ channel }}
        </dt-tab>
      </template>
      <dt-tab-panel v-for="(channel, i) in channels" :id="`panel-${i}`" :key="channel" :tab-id="`tab-${i}`">
        <dt-text as="p">{{ channel }}</dt-text>
      </dt-tab-panel>
    </dt-tab-group>
  </dt-box>
</template>
```

### Unread total on More

Give `#overflow` one `DtTabOverflow` to make your own More. The slot gets `count` (how many tabs are in the menu), `open` and `hiddenTabs` (`{ id, panelId, label, disabled }` for each, in order), so More can reflect what's hidden, such as the hidden tabs' unread total. `label` is the tab's `aria-label`, which an icon-only tab's menu row shows as its text; it's empty for a tab named by its text. Look tabs up by `id` or `panelId` in your own data. Show the unread total as a badge and keep the number of hidden tabs out of sight: put both in DtTabOverflow's `aria-label` and mark the badge `aria-hidden="true"`, so More is named, for example, "More, 7 hidden tabs, 12 unread". Without `aria-label`, DtTabOverflow names itself from its text and the count; when More shows alone, it's named for the selected tab, the group and the number of tabs. An `aria-label` replaces both names. When More shows alone, `hiddenTabs` includes the selected tab: a custom More should name or show it. Keep the selected tab with `selected` and `@change`, as this example does, and start More's name with it, as the default More does. Use the same badge type as the tabs' own counts, and put the badge in `#trailing`, as a tab does, with the chevron after it: More then keeps a tab's height and padding. Give More and each tab with a badge `trailing-class="d-pie-100"` for 8px after the badge or chevron.

```vue demo
<dt-box inline-size="600">
  <dt-tab-group aria-label="Inbox views" overflow="menu" :selected="unreadSelected" @change="(event) => (unreadSelected = event.selected)">
    <template #tabs>
      <dt-tab
        v-for="(view, i) in overflowViews"
        :id="`unread-tab-${i}`"
        :key="view"
        :panel-id="`unread-panel-${i}`"
        trailing-class="d-pie-100"
      >
        {{ view }}
        <template v-if="overflowUnread[i] !== '0'" #trailing>
          <dt-badge kind="count" :text="overflowUnread[i]" />
        </template>
      </dt-tab>
    </template>
    <template #overflow="{ count, hiddenTabs }">
      <dt-tab-overflow :aria-label="unreadMoreLabel(count, hiddenTabs)" trailing-class="d-pie-100">
        More
        <template #trailing="{ iconSize }">
          <dt-badge v-if="unreadTotal(hiddenTabs)" kind="count" aria-hidden="true" :text="String(unreadTotal(hiddenTabs))" />
          <dt-icon-chevron-down :size="iconSize" />
        </template>
      </dt-tab-overflow>
    </template>
    <dt-box border-width="200" border-color="subtle" padding-block="800" padding-inline="200" class="d-bas-dashed">
      <dt-tab-panel
        v-for="(view, i) in overflowViews"
        :id="`unread-panel-${i}`"
        :key="view"
        :tab-id="`unread-tab-${i}`"
      >
        <dt-text as="p" variant="code-xs" tone="muted" align="center">
          <strong>{{ view }}</strong> tab content panel
        </dt-text>
      </dt-tab-panel>
    </dt-box>
  </dt-tab-group>
</dt-box>
<!-- @code -->
<script setup>
import { ref } from 'vue';
import { DtBadge, DtBox, DtTab, DtTabGroup, DtTabOverflow, DtTabPanel, DtText } from '@dialpad/dialtone/vue';
import { DtIconChevronDown } from '@dialpad/dialtone-icons/vue';

const views = ['Overview', 'Activity', 'Reports', 'Recordings', 'Analytics', 'Billing', 'Settings', 'Integrations', 'Members', 'Audit log'];
// Unread counts by tab id.
const unread = { 'tab-0': 3, 'tab-3': 5, 'tab-6': 2, 'tab-8': 4 };
const selected = ref('panel-8');

function unreadTotal (hiddenTabs) {
  return hiddenTabs.reduce((sum, tab) => sum + (unread[tab.id] ?? 0), 0);
}

// When More shows alone, the selected tab is among the hidden ones: name it first, as the default More does.
function moreLabel (count, hiddenTabs) {
  const current = hiddenTabs.find(tab => tab.panelId === selected.value);
  if (current) {
    return `${views[current.id.replace('tab-', '')]}, Inbox views, ${count} tabs, ${unreadTotal(hiddenTabs)} unread`;
  }
  return `More, ${count} hidden ${count === 1 ? 'tab' : 'tabs'}, ${unreadTotal(hiddenTabs)} unread`;
}
</script>

<template>
  <dt-box inline-size="600">
    <dt-tab-group aria-label="Inbox views" overflow="menu" :selected="selected" @change="(event) => (selected = event.selected)">
      <template #tabs>
        <dt-tab v-for="(view, i) in views" :id="`tab-${i}`" :key="view" :panel-id="`panel-${i}`" trailing-class="d-pie-100">
          {{ view }}
          <template v-if="unread[`tab-${i}`]" #trailing>
            <dt-badge kind="count" :text="String(unread[`tab-${i}`])" />
          </template>
        </dt-tab>
      </template>
      <template #overflow="{ count, hiddenTabs }">
        <dt-tab-overflow :aria-label="moreLabel(count, hiddenTabs)" trailing-class="d-pie-100">
          More
          <template #trailing="{ iconSize }">
            <dt-badge v-if="unreadTotal(hiddenTabs)" kind="count" aria-hidden="true" :text="String(unreadTotal(hiddenTabs))" />
            <dt-icon-chevron-down :size="iconSize" />
          </template>
        </dt-tab-overflow>
      </template>
      <dt-tab-panel v-for="(view, i) in views" :id="`panel-${i}`" :key="view" :tab-id="`tab-${i}`">
        <dt-text as="p">{{ view }}</dt-text>
      </dt-tab-panel>
    </dt-tab-group>
  </dt-box>
</template>
```

### Icon-only More

An icon-only More needs `aria-label`, with the count in it, and a tooltip with the same text (`v-dt-tooltip`) so sighted readers see what it's called. Give the tooltip `placement: 'top'` and `fallbackPlacements: ['bottom']`: it opens above More, or below when there's no room above, never to a side over the tabs. The directive needs installing once in your app: `app.use(DtTooltipDirective)`.

```vue demo
<dt-box inline-size="600">
  <dt-tab-group aria-label="Call views" overflow="menu" :selected="kebabSelected" @change="(event) => (kebabSelected = event.selected)">
    <template #tabs>
      <dt-tab
        v-for="(view, i) in overflowViews"
        :id="`kebab-tab-${i}`"
        :key="view"
        :panel-id="`kebab-panel-${i}`"
      >
        {{ view }}
      </dt-tab>
    </template>
    <template #overflow="{ count, hiddenTabs }">
      <dt-tab-overflow
        v-dt-tooltip="{ message: kebabMoreLabel(count, hiddenTabs), placement: 'top', fallbackPlacements: ['bottom'] }"
        :aria-label="kebabMoreLabel(count, hiddenTabs)"
      >
        <template #startIcon="{ iconSize }">
          <dt-icon-more-vertical :size="iconSize" />
        </template>
      </dt-tab-overflow>
    </template>
    <dt-box border-width="200" border-color="subtle" padding-block="800" padding-inline="200" class="d-bas-dashed">
      <dt-tab-panel
        v-for="(view, i) in overflowViews"
        :id="`kebab-panel-${i}`"
        :key="view"
        :tab-id="`kebab-tab-${i}`"
      >
        <dt-text as="p" variant="code-xs" tone="muted" align="center">
          <strong>{{ view }}</strong> tab content panel
        </dt-text>
      </dt-tab-panel>
    </dt-box>
  </dt-tab-group>
</dt-box>
<!-- @code -->
<script setup>
// v-dt-tooltip needs DtTooltipDirective installed once: app.use(DtTooltipDirective).
import { ref } from 'vue';
import { DtBox, DtTab, DtTabGroup, DtTabOverflow, DtTabPanel, DtText } from '@dialpad/dialtone/vue';
import { DtIconMoreVertical } from '@dialpad/dialtone-icons/vue';

const views = ['Overview', 'Activity', 'Reports', 'Recordings', 'Analytics', 'Billing', 'Settings', 'Integrations', 'Members', 'Audit log'];
const selected = ref('panel-8');

// When More shows alone, the selected tab is among the hidden ones: name it first, as the default More does.
function moreLabel (count, hiddenTabs) {
  const current = hiddenTabs.find(tab => tab.panelId === selected.value);
  return current ? `${views[current.id.replace('tab-', '')]}, Call views, ${count} tabs` : `More tabs, ${count} hidden`;
}
</script>

<template>
  <dt-box inline-size="600">
    <dt-tab-group aria-label="Call views" overflow="menu" :selected="selected" @change="(event) => (selected = event.selected)">
      <template #tabs>
        <dt-tab v-for="(view, i) in views" :id="`tab-${i}`" :key="view" :panel-id="`panel-${i}`">
          {{ view }}
        </dt-tab>
      </template>
      <template #overflow="{ count, hiddenTabs }">
        <dt-tab-overflow
          v-dt-tooltip="{ message: moreLabel(count, hiddenTabs), placement: 'top', fallbackPlacements: ['bottom'] }"
          :aria-label="moreLabel(count, hiddenTabs)"
        >
          <template #startIcon="{ iconSize }">
            <dt-icon-more-vertical :size="iconSize" />
          </template>
        </dt-tab-overflow>
      </template>
      <dt-tab-panel v-for="(view, i) in views" :id="`panel-${i}`" :key="view" :tab-id="`tab-${i}`">
        <dt-text as="p">{{ view }}</dt-text>
      </dt-tab-panel>
    </dt-tab-group>
  </dt-box>
</template>
```

### Vertical

A column scrolls, or puts More at its bottom with the menu opening beside it. Give the column a height. For More, a `max-visible` cap can stand in for it; a scrolling column always needs one. Each group here fills a box 320px high: the first scrolls, the second has More.

```vue demo
<dt-box block-size="500" inline-size="100p">
  <dt-tab-group
    aria-label="Settings sections"
    orientation="vertical"
    overflow="scroll"
    selected="column-panel-8"
    class="d-h100p"
  >
    <template #tabs>
      <dt-tab
        v-for="(view, i) in overflowViews"
        :id="`column-tab-${i}`"
        :key="view"
        :panel-id="`column-panel-${i}`"
      >
        {{ view }}
      </dt-tab>
    </template>
    <dt-box border-width="200" border-color="subtle" inline-size="100p" padding-block="800" padding-inline="200" class="d-bas-dashed">
      <dt-tab-panel
        v-for="(view, i) in overflowViews"
        :id="`column-panel-${i}`"
        :key="view"
        :tab-id="`column-tab-${i}`"
      >
        <dt-text as="p" variant="code-xs" tone="muted" align="center">
          <strong>{{ view }}</strong> tab content panel
        </dt-text>
      </dt-tab-panel>
    </dt-box>
  </dt-tab-group>
</dt-box>
<!-- @code -->
<script setup>
import { DtBox, DtTab, DtTabGroup, DtTabPanel, DtText } from '@dialpad/dialtone/vue';

const views = ['Overview', 'Activity', 'Reports', 'Recordings', 'Analytics', 'Billing', 'Settings', 'Integrations', 'Members', 'Audit log'];
</script>

<template>
  <dt-box block-size="500">
    <dt-tab-group
      aria-label="Settings sections"
      orientation="vertical"
      overflow="scroll"
      selected="panel-8"
      class="d-h100p"
    >
      <template #tabs>
        <dt-tab v-for="(view, i) in views" :id="`tab-${i}`" :key="view" :panel-id="`panel-${i}`">
          {{ view }}
        </dt-tab>
      </template>
      <dt-tab-panel v-for="(view, i) in views" :id="`panel-${i}`" :key="view" :tab-id="`tab-${i}`">
        <dt-text as="p">{{ view }}</dt-text>
      </dt-tab-panel>
    </dt-tab-group>
  </dt-box>
</template>
```

<!-- @example {"key":"vertical-menu"} -->
```vue demo
<dt-box block-size="500" inline-size="100p">
  <dt-tab-group
    aria-label="Settings sections"
    orientation="vertical"
    overflow="menu"
    selected="column-menu-panel-8"
    class="d-h100p"
  >
    <template #tabs>
      <dt-tab
        v-for="(view, i) in overflowViews"
        :id="`column-menu-tab-${i}`"
        :key="view"
        :panel-id="`column-menu-panel-${i}`"
      >
        {{ view }}
      </dt-tab>
    </template>
    <dt-box border-width="200" border-color="subtle" inline-size="100p" padding-block="800" padding-inline="200" class="d-bas-dashed">
      <dt-tab-panel
        v-for="(view, i) in overflowViews"
        :id="`column-menu-panel-${i}`"
        :key="view"
        :tab-id="`column-menu-tab-${i}`"
      >
        <dt-text as="p" variant="code-xs" tone="muted" align="center">
          <strong>{{ view }}</strong> tab content panel
        </dt-text>
      </dt-tab-panel>
    </dt-box>
  </dt-tab-group>
</dt-box>
<!-- @code -->
<script setup>
import { DtBox, DtTab, DtTabGroup, DtTabPanel, DtText } from '@dialpad/dialtone/vue';

const views = ['Overview', 'Activity', 'Reports', 'Recordings', 'Analytics', 'Billing', 'Settings', 'Integrations', 'Members', 'Audit log'];
</script>

<template>
  <dt-box block-size="500">
    <dt-tab-group
      aria-label="Settings sections"
      orientation="vertical"
      overflow="menu"
      selected="panel-8"
      class="d-h100p"
    >
      <template #tabs>
        <dt-tab v-for="(view, i) in views" :id="`tab-${i}`" :key="view" :panel-id="`panel-${i}`">
          {{ view }}
        </dt-tab>
      </template>
      <dt-tab-panel v-for="(view, i) in views" :id="`panel-${i}`" :key="view" :tab-id="`tab-${i}`">
        <dt-text as="p">{{ view }}</dt-text>
      </dt-tab-panel>
    </dt-tab-group>
  </dt-box>
</template>
```

### Keyboard

With `scroll`, the keyboard works as it does without overflow. With `menu` (or `max-visible`):

| Key | Where | What it does |
| --- | --- | --- |
| Arrow keys | Tablist | Move between the tabs in the row (or column), then to More: past the last tab, or before the first, focus goes to More. The hidden tabs are in the menu. |
| `Home` | Tablist, More | Moves to the first tab in the row (or column). |
| `End` | Tablist, More | Moves to More, or stays there. When every tab fits and More is hidden, moves to the last tab. |
| Arrow keys, `End` | Tablist, disabled group | More can't take focus: the arrows go round the row, and `End` moves to the last tab. |
| `Tab` | Tablist | Moves to More, after the tablist. In a disabled group, More can't take focus: moves past the row. |
| `Right` | More, in a row | Moves to the first tab in the row. |
| `Left` | More, in a row | Moves to the last tab in the row. |
| `Up` | More, in a column | Moves to the last tab in the column. |
| `Enter`, `Space`, `Down` | More | Opens the menu on its first row, or on the selected tab's row when every tab is in More. |
| `Up` | More, in a row | Opens the menu on its last row. |
| `Up`, `Down`, `Home`, `End` | Menu | Move between rows. A letter moves to the next row starting with it (A to Z). |
| `Enter`, `Space` | Plain row | Selects the tab, closes the menu and focuses the tab. When More shows alone, focus returns to More. |
| `Enter` | Link row (`href` or `to`) | Follows the link, as a click does. |
| `Space` | Link row | Does nothing: Space doesn't follow links in Dialtone menus. |
| `Escape` | Menu | Closes the menu and focuses More. |
| `Tab` | Menu | Closes the menu and moves on. |

Without `navigation`, a pick from the menu runs as a click on the tab in the row does: the tab's own `@click`, then `before-change`, then `change`. Prevent either and the menu stays open with the selection unchanged. Use one of these to veto a pick: native listeners on the tab's element, such as a capture-phase click listener, don't run for a menu row. Without `navigation`, with `activation-mode="auto"`, arrow keys in the row, and back from More, select as they move, and an arrow or `End` onto More selects nothing; rows in the menu select on `Enter`, `Space` or a click.

### Tab content in menu rows

A row shows the hidden tab's own slots, so a tab reads the same in the row and the menu. A few things don't carry over.

| On the tab | In its menu row |
| --- | --- |
| Default slot (the label) | Row text. An icon-only tab's name (below) is its row text. |
| `aria-label` | The row's accessible name, as on the tab. An empty one leaves the row named by its text. `hiddenTabs` and `#overflowItem` give it as `label`. |
| `leading`, `startIcon`, `blockStartIcon` | Row start, in that order. Icons at size 200. |
| `endIcon`, `blockEndIcon`, `trailing` | Row end, in that order. |
| `blockStartIcon`, `blockEndIcon` | In line with the label, not above or below it. |
| `href` (with `target`, `rel`) or `to` (with `replace`) | The row is a link to the same place. |
| `disabled` | The row is disabled. |
| `tab-class`, `label-class`, `leading-class`, `trailing-class`, `block-start-icon-class`, `block-end-icon-class` | Not applied. Style row content with `#overflowItem` and `overflow-item-class`. |
| `@click` | Called with the row's click or key event. Not called for a modified (Ctrl, Cmd, Shift, Alt) or middle click on a link row: the browser handles the link, and the group emits nothing. |
| `@focus` | Not called: the row is a different element. |

Keep tab slots presentational. A hidden tab's slots render again in its menu row: when the menu first opens, and again each time the tab moves back into the menu. Content with its own state or side effects runs each time. For such tabs, use `#overflowItem`: it replaces the row's content (it gets `tab`: `{ id, panelId, label, disabled }`, where `label` is the tab's `aria-label`), so the tab's own slot content isn't run again, while the group keeps the row's role, focus, link and activation. When More shows alone, the default More also renders the selected tab's start icon slot; give `#overflow` a DtTabOverflow with its own text or start icon to keep that slot from running there. `overflow-item-class` styles that content; `overflow-class` styles More's container.

### Things to know

- **Where the menu renders:** the More menu renders in the page's body, so a container that clips its content doesn't cut it off. To keep it next to More in the reading order, pass `:overflow-menu-props="{ appendTo: 'parent' }"`, only where no ancestor clips (`overflow` hidden or auto). Inside a shadow root the menu always stays next to More, even with `appendTo: 'body'`, so a container that clips inside the shadow root can cut it off. From the menu in the body, Tab moves on from More, except in a group the parent page's app mounts inside an iframe: there Tab returns to More. When you set `inert` on the tabs, or on an element around them in the same document or shadow root, an open More menu closes without picking a tab. A modal `<dialog>` isn't affected by `inert` set outside it, so a menu inside one stays open.
- **Styling the menu:** the menu renders in the page's body, so styles set on a wrapper around the tabs (CSS variables, fonts, colors) don't reach it beyond direction and color mode. Style it with `overflowMenuProps`' `listClass`, or keep it next to More with `appendTo: 'parent'`.
- **Changing `overflow` at runtime** remounts the tabs' slot content.
- **Server rendering:** before the page's JavaScript runs, a `menu` row shows whole tabs, clipped to one row. More shows there only in browsers with scroll-driven animations, and a selected tab far down the list isn't pinned until the group measures.
- **Route-driven tabs:** use [navigation](#navigation). Its `selected` comes from the route, so a deep-linked tab is current and, with `menu`, pinned in the row.
- **Replacing a workaround:** if you keep tabs on one row with your own `nowrap` or scroll styles, remove them and set `overflow="scroll"`; the group then keeps the selected tab in view and the fades in step.

## Advanced usages

### Automatic mode

By default, tabs use manual activation — the user must press `Enter` or `Space` after focusing a tab to select it. Set `activation-mode="auto"` to select tabs immediately on focus via arrow keys, following the <a class="d-link" href="https://www.w3.org/WAI/ARIA/apg/patterns/tabs/" target="_blank">WAI-ARIA Tabs pattern</a>.

```vue demo
<example-tabs activation-mode="auto" />
<!-- @code -->
<dt-tab-group aria-label="Label Example Group" activation-mode="auto">
  <template #tabs>
    <dt-tab id="1" panel-id="2" selected>First tab</dt-tab>
    <dt-tab id="3" panel-id="4">Second tab</dt-tab>
    <dt-tab id="5" panel-id="6">Third tab</dt-tab>
  </template>
</dt-tab-group>
```

### Validation before changing tabs

If you need to do some validation before changing tabs, you can use the `before-change` event. If the event handler is prevented, the tab change will be cancelled.

```vue demo
<example-tabs validate />
<!-- @code -->
<dt-tab-group aria-label="Label Example Group" @before-change="confirmBeforeLeave">
  <template #tabs>
    <dt-tab id="1" panel-id="2" selected>First tab</dt-tab>
    <dt-tab id="3" panel-id="4">Second tab</dt-tab>
    <dt-tab id="5" panel-id="6">Third tab</dt-tab>
  </template>
</dt-tab-group>
<script setup>
  function confirmBeforeLeave (event) {
    const confirmed = confirm("Are you sure to change tab?");
    if (!confirmed) {
      event.preventDefault();
    }
  }
</script>
```

## Accessibility

To create accessible tabs, be sure to implement the <a class="d-link" href="https://www.w3.org/TR/wai-aria-practices-1.1/examples/tabs/tabs-2/tabs.html" target="_blank">proper keyboard navigation</a> and utilize the following ARIA roles to properly declare element roles, content relationships, and current status:

<component-accessible-table component-name="tabs" />

<script setup>
  import { ref } from 'vue';
  import { DtIconBoxSelect, DtIconInbox, DtIconChevronDown, DtIconMoreVertical } from '@dialpad/dialtone-icons/vue';
  import ExampleTabs from "@exampleComponents/ExampleTabs.vue";

  // The Overflow examples' tabs, and each tab's unread count.
  const overflowViews = ref(['Overview', 'Activity', 'Reports', 'Recordings', 'Analytics', 'Billing', 'Settings', 'Integrations', 'Members', 'Audit log']);
  const overflowUnread = ref(['3', '0', '0', '5', '0', '0', '2', '0', '4', '0']);
  // The long menu example's tabs: enough that the More menu scrolls.
  const overflowChannels = Array.from({ length: 30 }, (_, i) => `Channel ${i + 1}`);

  // The hidden tabs' unread total: each tab's id ends in its index.
  function unreadTotal (hiddenTabs) {
    return hiddenTabs.reduce((sum, tab) => sum + Number(overflowUnread.value[tab.id.split('-').pop()]), 0);
  }

  // The custom More examples' selected tabs. When More shows alone, the selected tab is among the hidden ones, and
  // More's name starts with it, as the default More's does.
  const unreadSelected = ref('unread-panel-8');
  const kebabSelected = ref('kebab-panel-8');
  const selectedView = (hiddenTabs, selected) => {
    const current = hiddenTabs.find(tab => tab.panelId === selected);
    return current ? overflowViews.value[current.id.split('-').pop()] : '';
  };
  function unreadMoreLabel (count, hiddenTabs) {
    const view = selectedView(hiddenTabs, unreadSelected.value);
    if (view) return `${view}, Inbox views, ${count} tabs, ${unreadTotal(hiddenTabs)} unread`;
    return `More, ${count} hidden ${count === 1 ? 'tab' : 'tabs'}, ${unreadTotal(hiddenTabs)} unread`;
  }
  function kebabMoreLabel (count, hiddenTabs) {
    const view = selectedView(hiddenTabs, kebabSelected.value);
    return view ? `${view}, Call views, ${count} tabs` : `More tabs, ${count} hidden`;
  }
</script>

## Vue API

### Tab group

<component-vue-api component-name="tabgroup" :also-import="['tab', 'tabpanel', 'taboverflow']" />

### Tab panel

<component-vue-api component-name="tabpanel" :show-import="false" />

### Tab

<component-vue-api component-name="tab" :show-import="false" />

### Tab overflow

Your own More trigger, in DtTabGroup's `#overflow` slot with `overflow="menu"`.

<component-vue-api component-name="taboverflow" :show-import="false" />

## Classes

<component-class-table component-name="tabs" />
