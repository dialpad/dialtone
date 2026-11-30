---
title: Tabs
status: ready
thumb: true
description: Navigation for switching between related panels on one page.
storybook: https://dialtone.dialpad.com/vue/?path=/story/components-tabs--default
figma_url: https://www.figma.com/design/W58r5BkO8qTw3vem9YieJd/DT9-Component-Library--Rebrand-2025-?node-id=2129-4760
keywords: ["tab panel", "tab navigation", "d-tabs", "DtTabGroup", "dt-tab-group", "DtTab", "dt-tab", "DtTabPanel", "dt-tab-panel", "tabbar"]
combinator: DtTabGroup
---

## Variants

### Default

```vue demo
<div class="d-w100p">
  <example-tabs />
</div>
<!-- @code -->
<dt-tab-group label="Label Example Group">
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
<dt-tab-group label="Label Example Group" borderless>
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
<dt-tab-group label="Label Example Group" kind="muted">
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
<dt-tab-group label="Label Example Group" outlined>
  <template #tabs>
    <dt-tab id="1" panel-id="2" selected>First tab</dt-tab>
    <dt-tab id="3" panel-id="4">Second tab</dt-tab>
    <dt-tab id="5" panel-id="6">Third tab</dt-tab>
  </template>
</dt-tab-group>
```

### Muted Outlined

Combines muted kind with outlined selected state.

```vue demo
<div class="d-w100p">
  <example-tabs kind="muted" outlined />
</div>
<!-- @code -->
<dt-tab-group label="Label Example Group" kind="muted" outlined>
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
<dt-tab-group label="Label Example Group">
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
<dt-tab-group label="Label Example Group" disabled>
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
<dt-tab-group label="Label Example Group" v-dt-mode:invert>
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
  <dt-tab-group label="Label Example Group" spread="grow">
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
  <dt-tab-group label="Label Example Group" spread="equal">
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
  <dt-tab-group label="Label Example Group" :size="100">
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
  <dt-tab-group label="Label Example Group" :size="200">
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
  <dt-tab-group label="Label Example Group">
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
  <dt-tab-group label="Label Example Group" :size="400">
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
  <dt-tab-group label="Label Example Group" :size="500">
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
<dt-tab-group label="Label Example Group" :size="100|200|300|400|500">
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
  <dt-tab-group label="Label Example Group">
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
  <dt-tab-group label="Vertical icon placement">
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

### Leading & Trailing

Use the `#leading` and `#trailing` slots on `dt-tab` to render content like badges or count indicators alongside tab labels. Use `leading-class` and `trailing-class` to adjust padding.

```vue demo
<!-- @wrapper -->
<div class="d-w100p">
  <dt-tab-group label="Label Example Group">
    <template #tabs>
      <dt-tab id="lt1" panel-id="lt2" selected trailing-class="d-pie-100">
        Inbox
        <template #trailing>
          <dt-badge kind="counter" variant="count" emphasis="strong" label="9" />
        </template>
      </dt-tab>
      <dt-tab id="lt3" panel-id="lt4" trailing-class="d-pie-100">
        Archive
        <template #trailing>
          <dt-badge kind="counter" variant="count" label="99+" />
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
<dt-tab-group label="Label Example Group" orientation="vertical">
  <template #tabs>
    <dt-tab id="1" panel-id="2" selected>First tab</dt-tab>
    <dt-tab id="3" panel-id="4">Second tab</dt-tab>
    <dt-tab id="5" panel-id="6">Third tab</dt-tab>
  </template>
</dt-tab-group>
```

## Advanced Usages

### Automatic Mode

By default, tabs use manual activation — the user must press `Enter` or `Space` after focusing a tab to select it. Set `activation-mode="auto"` to select tabs immediately on focus via arrow keys, following the <a class="d-link" href="https://www.w3.org/WAI/ARIA/apg/patterns/tabs/" target="_blank">WAI-ARIA Tabs pattern</a>.

```vue demo
<example-tabs activation-mode="auto" />
<!-- @code -->
<dt-tab-group label="Label Example Group" activation-mode="auto">
  <template #tabs>
    <dt-tab id="1" panel-id="2" selected>First tab</dt-tab>
    <dt-tab id="3" panel-id="4">Second tab</dt-tab>
    <dt-tab id="5" panel-id="6">Third tab</dt-tab>
  </template>
</dt-tab-group>
```

### Validation Before Changing Tabs

If you need to do some validation before changing tabs, you can use the `before-change` event. If the event handler is prevented, the tab change will be cancelled.

```vue demo
<example-tabs validate />
<!-- @code -->
<dt-tab-group label="Label Example Group" @before-change="confirmBeforeLeave">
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
  import { DtIconBoxSelect, DtIconInbox } from '@dialpad/dialtone-icons/vue';
  import ExampleTabs from "@exampleComponents/ExampleTabs.vue";
</script>

## Vue API

### Tab Group

<component-vue-api component-name="tabgroup" :also-import="['tab', 'tabpanel']" />

### Tab Panel

<component-vue-api component-name="tabpanel" :show-import="false" />

### Tab

<component-vue-api component-name="tab" :show-import="false" />

## Classes

<component-class-table component-name="tabs" />
