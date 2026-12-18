---
title: Split button
description: Primary action paired with a menu for related actions.
status: ready
thumb: true
storybook: https://dialtone.dialpad.com/vue/?path=/story/components-split-button--default
figma_url: https://www.figma.com/design/W58r5BkO8qTw3vem9YieJd/DT9-Component-Library--Rebrand-2025-?node-id=19800-32233
keywords: ["dropdown button", "button with menu", "d-split-button", "DtSplitButton", "dt-split-button", "menu button", "combo button"]
combinator: DtSplitButton
---

## Usage

This dual-functionality allows for surfacing variations of the default action. It conserves space in the interface and reduces cognitive load. While versatile, they should be used judiciously to avoid overwhelming users or cluttering the UI.

In addition to the [Button component's](button.md) documentation:

- The default button supports text or icons, while the secondary action is always an icon.
- The secondary action selected from its menu replaces the primary action.
- Ensure that primary and secondary actions are clearly labeled to avoid user confusion.
- Tooltips (`start-tooltip-text`, `end-tooltip-text`) need `app.use(DtTooltipDirective)`, and a `dropdownList` menu needs `app.use(DtFocustrapDirective)`, once in your app. Without them, tooltips don't show and Tab leaves the menu, and in development the console says so.

<dialtone-usage>
<template #do>

- Use Split Buttons when you need to offer a default action paired with closely related actions, such as "Save" with secondary actions like "Save as Draft" or "Save all."
- Reserve for scenarios where multiple related actions can reasonably be grouped within the same context via the secondary action.

</template>
<template #dont>

- Avoid using if the secondary action is unrelated or distantly related.
- Refrain from grouping multiple Split Buttons together, as this can lead to a cluttered and confusing interface.

</template>
</dialtone-usage>

## Variants

### Base

```vue demo
<!-- @wrapper -->
<dt-stack direction="row" gap="100">
  <dt-split-button end-tooltip-text="More calling options">
    Place call
    <template #dropdownList>
      <dt-list-item role="menuitem" navigation-type="arrow-keys"> Option 1 </dt-list-item>
      <dt-list-item role="menuitem" navigation-type="arrow-keys"> Option 2 </dt-list-item>
      <dt-list-item role="menuitem" navigation-type="arrow-keys"> Option 3 </dt-list-item>
    </template>
  </dt-split-button>
  <dt-split-button importance="outlined" end-tooltip-text="More calling options">
    Place call
    <template #dropdownList>
      <dt-list-item role="menuitem" navigation-type="arrow-keys"> Option 1 </dt-list-item>
      <dt-list-item role="menuitem" navigation-type="arrow-keys"> Option 2 </dt-list-item>
      <dt-list-item role="menuitem" navigation-type="arrow-keys"> Option 3 </dt-list-item>
    </template>
  </dt-split-button>
  <dt-split-button importance="clear" end-tooltip-text="More calling options">
    Place call
    <template #dropdownList>
      <dt-list-item role="menuitem" navigation-type="arrow-keys"> Option 1 </dt-list-item>
      <dt-list-item role="menuitem" navigation-type="arrow-keys"> Option 2 </dt-list-item>
      <dt-list-item role="menuitem" navigation-type="arrow-keys"> Option 3 </dt-list-item>
    </template>
  </dt-split-button>
</dt-stack>
```

### Critical

```vue demo
<!-- @wrapper -->
<dt-stack direction="row" gap="100">
  <dt-split-button kind="critical" end-tooltip-text="More calling options">
    Place call
    <template #dropdownList>
      <dt-list-item role="menuitem" navigation-type="arrow-keys"> Option 1 </dt-list-item>
      <dt-list-item role="menuitem" navigation-type="arrow-keys"> Option 2 </dt-list-item>
      <dt-list-item role="menuitem" navigation-type="arrow-keys"> Option 3 </dt-list-item>
    </template>
  </dt-split-button>
  <dt-split-button importance="outlined" kind="critical" end-tooltip-text="More calling options">
    Place call
    <template #dropdownList>
      <dt-list-item role="menuitem" navigation-type="arrow-keys"> Option 1 </dt-list-item>
      <dt-list-item role="menuitem" navigation-type="arrow-keys"> Option 2 </dt-list-item>
      <dt-list-item role="menuitem" navigation-type="arrow-keys"> Option 3 </dt-list-item>
    </template>
  </dt-split-button>
  <dt-split-button importance="clear" kind="critical" end-tooltip-text="More calling options">
    Place call
    <template #dropdownList>
      <dt-list-item role="menuitem" navigation-type="arrow-keys"> Option 1 </dt-list-item>
      <dt-list-item role="menuitem" navigation-type="arrow-keys"> Option 2 </dt-list-item>
      <dt-list-item role="menuitem" navigation-type="arrow-keys"> Option 3 </dt-list-item>
    </template>
  </dt-split-button>
</dt-stack>
```

### Positive

```vue demo
<!-- @wrapper -->
<dt-stack direction="row" gap="100">
    <dt-split-button kind="positive" end-tooltip-text="More calling options"> Place call </dt-split-button>
    <dt-split-button importance="outlined" kind="positive" end-tooltip-text="More calling options"> Place call </dt-split-button>
    <dt-split-button importance="clear" kind="positive" end-tooltip-text="More calling options"> Place call </dt-split-button>
</dt-stack>
```

### Muted

```vue demo
<!-- @wrapper -->
<dt-stack direction="row" gap="100">
    <dt-split-button importance="outlined" kind="muted" end-tooltip-text="More calling options"> Place call </dt-split-button>
    <dt-split-button importance="clear" kind="muted" end-tooltip-text="More calling options"> Place call </dt-split-button>
</dt-stack>
```

### Disabled

Use the `disabled` prop to disable both buttons, or use `start-disabled` and `end-disabled` to disable each button independently.

```vue demo
<!-- @wrapper -->
<dt-stack direction="row" gap="100">
    <dt-split-button disabled end-tooltip-text="More calling options"> Both disabled </dt-split-button>
    <dt-split-button start-disabled end-tooltip-text="More calling options"> Start disabled </dt-split-button>
    <dt-split-button end-disabled end-tooltip-text="More calling options"> End disabled </dt-split-button>
</dt-stack>
```

### Active

```vue demo
<!-- @wrapper -->
<dt-stack direction="row" gap="100">
  <dt-split-button start-active end-tooltip-text="More calling options"> Start active </dt-split-button>
  <dt-split-button end-active end-tooltip-text="More calling options"> End active </dt-split-button>
</dt-stack>
```

### No divider

Use `:show-divider="false"` to hide the vertical divider between the start and end buttons. This is only available for the `clear` importance variant.

```vue demo
<!-- @wrapper -->
<dt-stack direction="row" gap="100">
  <dt-split-button importance="clear" kind="muted" :show-divider="false" end-tooltip-text="More calling options">
    Place call
    <template #dropdownList>
      <dt-list-item role="menuitem" navigation-type="arrow-keys"> Option 1 </dt-list-item>
      <dt-list-item role="menuitem" navigation-type="arrow-keys"> Option 2 </dt-list-item>
      <dt-list-item role="menuitem" navigation-type="arrow-keys"> Option 3 </dt-list-item>
    </template>
  </dt-split-button>
  <dt-split-button importance="clear" :show-divider="false" end-tooltip-text="More calling options">
    Place call
    <template #dropdownList>
      <dt-list-item role="menuitem" navigation-type="arrow-keys"> Option 1 </dt-list-item>
      <dt-list-item role="menuitem" navigation-type="arrow-keys"> Option 2 </dt-list-item>
      <dt-list-item role="menuitem" navigation-type="arrow-keys"> Option 3 </dt-list-item>
    </template>
  </dt-split-button>
</dt-stack>
```

## Sizes

```vue demo
<!-- @wrapper -->
<dt-stack direction="row" gap="100">
  <dt-split-button :size="100" end-tooltip-text="More calling options"> 100 </dt-split-button>
  <dt-split-button :size="200" end-tooltip-text="More calling options"> 200 </dt-split-button>
  <dt-split-button :size="300" end-tooltip-text="More calling options"> 300 </dt-split-button>
  <dt-split-button :size="400" end-tooltip-text="More calling options"> 400 </dt-split-button>
  <dt-split-button :size="500" end-tooltip-text="More calling options"> 500 </dt-split-button>
</dt-stack>
```

## Loading

```vue demo
<!-- @wrapper -->
<dt-stack direction="row" gap="100">
  <dt-split-button start-loading end-tooltip-text="More calling options"> Place call </dt-split-button>
  <dt-split-button start-loading importance="outlined" end-tooltip-text="More calling options"> Place call </dt-split-button>
  <dt-split-button start-loading importance="clear" end-tooltip-text="More calling options"> Place call </dt-split-button>
</dt-stack>
```

## Navigation

The start button supports navigation via `start-href` (renders as `<a>`) or `start-to` (renders as `<router-link>`). Navigation only applies to the start button — the end button is a dropdown trigger.

### External link

```vue demo
<dt-split-button
  start-href="https://dialpad.com"
  start-target="_blank"
  start-rel="noopener noreferrer"
  end-tooltip-text="More options"
>
  Visit Dialpad
  <template #dropdownList>
    <dt-list-item role="menuitem" navigation-type="arrow-keys"> Option 1 </dt-list-item>
    <dt-list-item role="menuitem" navigation-type="arrow-keys"> Option 2 </dt-list-item>
  </template>
</dt-split-button>
```

### Router link

```vue demo
<dt-split-button
  start-to="/components/button"
  end-tooltip-text="More options"
>
  Go to DtButton docs
  <template #dropdownList>
    <dt-list-item role="menuitem" navigation-type="arrow-keys"> Option 1 </dt-list-item>
    <dt-list-item role="menuitem" navigation-type="arrow-keys"> Option 2 </dt-list-item>
  </template>
</dt-split-button>
```

## Icon support

### Icon and label

```vue demo
<!-- @wrapper -->
<dt-stack direction="row" gap="100" wrap>
  <dt-split-button importance="outlined" end-tooltip-text="More calling options">
    <template #startIcon="{ size }">
      <dt-icon-phone :size="size" />
    </template>
    Place call
  </dt-split-button>
  <dt-split-button importance="outlined" start-icon-position="blockStart" end-tooltip-text="More calling options">
    <template #startIcon="{ size }">
      <dt-icon-phone :size="size" />
    </template>
    Place call
  </dt-split-button>
  <dt-split-button importance="outlined" start-icon-position="end" end-tooltip-text="More calling options">
    <template #startIcon="{ size }">
      <dt-icon-phone :size="size" />
    </template>
    Place call
  </dt-split-button>
  <dt-split-button importance="outlined" start-icon-position="blockEnd" end-tooltip-text="More calling options">
    <template #startIcon="{ size }">
      <dt-icon-phone :size="size" />
    </template>
    Place call
  </dt-split-button>
</dt-stack>
```

### Dual icons on start button

Use `#startIcon` and `#startEndIcon` together to place icons at both the start and end positions
within the start button. This uses the same dual-icon pattern as [DtButton](/components/button.html#start-and-end-icons).

```vue demo
<dt-split-button importance="outlined" end-tooltip-text="More calling options">
  <template #startIcon="{ size }">
    <dt-icon-phone :size="size" />
  </template>
  <template #startEndIcon="{ size }">
    <dt-icon-arrow-down :size="size" />
  </template>
  Place call
</dt-split-button>
```

### Custom end button icon

Use `#endIcon` to replace the default chevron icon on the end (omega) button.

```vue demo
<dt-split-button importance="outlined" end-tooltip-text="More calling options">
  <template #startIcon="{ size }">
    <dt-icon-phone :size="size" />
  </template>
  <template #endIcon="{ size }">
    <dt-icon-more-vertical :size="size" />
  </template>
  Place call
</dt-split-button>
```

### Icon only

```vue demo
<!-- @wrapper -->
<dt-stack direction="row" gap="100">
  <dt-split-button end-tooltip-text="More calling options" start-tooltip-text="Place call">
    <template #startIcon="{ size }">
      <dt-icon-phone :size="size" />
    </template>
  </dt-split-button>
  <dt-split-button importance="outlined" kind="muted" end-tooltip-text="More calling options" start-tooltip-text="Place call">
    <template #startIcon="{ size }">
      <dt-icon-phone :size="size" />
    </template>
  </dt-split-button>
  <dt-split-button importance="clear" kind="critical" end-tooltip-text="More calling options" start-tooltip-text="Place call">
    <template #startIcon="{ size }">
      <dt-icon-phone :size="size" />
    </template>
  </dt-split-button>
</dt-stack>
```

## Leading & trailing

The `#leading` and `#trailing` slots are forwarded to the start button. Use `start-leading-class` and `start-trailing-class` to style the containers.

```vue demo
<!-- @wrapper -->
<dt-stack direction="row" gap="100">
  <dt-split-button
    importance="outlined"
    end-tooltip-text="More calling options"
    start-trailing-class="d-pie-100"
  >
    Place call
    <template #trailing>
      <dt-keyboard-shortcut shortcut="{cmd}+N" />
    </template>
  </dt-split-button>
  <dt-split-button
    importance="outlined"
    end-tooltip-text="More calling options"
    start-leading-class="d-pis-100"
  >
    Place call
    <template #leading>
      <dt-badge kind="counter" variant="count" label="3" />
    </template>
  </dt-split-button>
</dt-stack>
```

## Dropdown scrollbar

The `dropdownList` menu shows the [Dialtone scrollbar](/components/dropdown.md#with-the-dialtone-scrollbar) when its items overflow, on by default in apps with the scrollbar set up; set `:dropdown-scrollbar="false"` to keep the native scrollbar.

## Accessibility

In addition to the [Button component's](button.md#accessibility) accessibility documentation:

- An icon-only primary action and the secondary action require a [Tooltip](tooltip.md) to indicate its function.
- While the secondary action is focused, pressing `Enter` or `Space` triggers its action, displaying a [Dropdown component](dropdown.md) or [Popover component](popover.md).

For `dropdownList` content, use `role="menuitem"` for actions. Persistent mutually exclusive menu choices explicitly use `menuitemradio` with consumer-owned `selected` state. See [ListItem role guidance](list-item.md#roles-and-selection); a checkmark alone does not imply a radio role.

## Vue API

<component-vue-api component-name="splitButton" />

## Classes

<component-class-table component-name="split-button" />

<script setup>
import { DtIconPhone, DtIconArrowDown, DtIconMoreVertical } from '@dialpad/dialtone-icons/vue';
</script>
