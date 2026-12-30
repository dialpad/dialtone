---
title: Dropdown
description: Triggerable menu for actions or choices.
status: ready
thumb: true
storybook: https://dialtone.dialpad.com/vue/?path=/story/components-dropdown--default
figma_url: https://www.figma.com/design/W58r5BkO8qTw3vem9YieJd/DT9-Component-Library--Rebrand-2025-?node-id=10732-69099
keywords: ["select","menu","picker","d-dropdown","DtDropdown","dt-dropdown","scrollbar","overflow"]
combinator: DtDropdown
---

## Usage

Use Dropdown for menu actions or choices that stay set. Use `role="menuitem"` for actions, `role="menuitemradio"` to pick one, and `role="menuitemcheckbox"` to turn several things on and off. Use a native select or [Combobox](/components/combobox.md) for form-value selection; listbox choices keep `role="option"`.

- The dropdown component provides accessibility controls when using with List item component.
- The dropdown has two major pieces that are provided as required named slots: the anchor and the list.
- The **anchor** slot contains the element that controls the dropdown's visibility. It supplies `aria-expanded`, `aria-controls`, and `aria-haspopup` directly as slot props. Bind those three attributes explicitly to the trigger to preserve consumer refs; do not forward the internal `ref` slot prop. `aria-controls` refers to the popup element with `role="menu"`.
- The **list** slot contains a list of items to show as dropdown menu items.

## Variants and examples

### Default

```vue demo
<dt-dropdown navigation-type="arrow-keys">
  <template #anchor="anchorAttrs">
    <dt-button
      :aria-expanded="anchorAttrs['aria-expanded']"
      :aria-controls="anchorAttrs['aria-controls']"
      :aria-haspopup="anchorAttrs['aria-haspopup']"
    >
      Click to open
    </dt-button>
  </template>
  <template #list="{ close }">
    <dt-list-item
      v-for="(item) in items"
      :key="item.id"
      role="menuitem"
      navigation-type="arrow-keys"
      @click="close"
    >
      {{ item.name }}
    </dt-list-item>
  </template>
</dt-dropdown>
```

### With sections and headings

```vue demo
<dt-dropdown navigation-type="arrow-keys">
  <template #anchor="anchorAttrs">
    <dt-button
      :aria-expanded="anchorAttrs['aria-expanded']"
      :aria-controls="anchorAttrs['aria-controls']"
      :aria-haspopup="anchorAttrs['aria-haspopup']"
    >
      Click to open
    </dt-button>
  </template>
  <template #list="{ close }">
    <dt-list-item-group
      heading-class="d-py-50 d-px-100 d-c-default d-fc-tertiary d-label--sm"
      heading="Menu Heading A"
    >
      <dt-list-item
        role="menuitem"
        navigation-type="arrow-keys"
        @click="close"
      >
        Menu Item 1
      </dt-list-item>
      <dt-dropdown-separator />
      <dt-list-item
        role="menuitem"
        navigation-type="arrow-keys"
        @click="close"
      >
        Menu Item 2
      </dt-list-item>
    </dt-list-item-group>
    <dt-dropdown-separator />
    <dt-list-item-group
      heading-class="d-py-50 d-px-100 d-c-default d-fc-tertiary d-label--sm"
      heading="Menu Heading B"
    >
      <dt-list-item
        role="menuitem"
        navigation-type="arrow-keys"
        @click="close"
      >
        Menu Item 3
      </dt-list-item>
    </dt-list-item-group>
  </template>
</dt-dropdown>
```

### Context menu

Set `openOnContext=true` to open the menu on right-click (context menu) and disable the default trigger behavior. This example retains an existing context-menu accessibility gap: the focusable wrapper does not receive the popup ARIA attributes.

```vue demo
<dt-dropdown navigation-type="arrow-keys" :open-on-context="true">
  <template #anchor>
    <div
      class="d-ba d-bas-dashed d-w-400 d-py-600 d-ta-center d-bgc-black-300"
    >
      Right click to open
    </div>
  </template>
  <template #list="{ close }">
    <dt-list-item
      v-for="(item) in items"
      :key="item.id"
      role="menuitem"
      navigation-type="arrow-keys"
      @click="close"
    >
      {{ item.name }}
    </dt-list-item>
  </template>
</dt-dropdown>
```

### With the Dialtone scrollbar

Set `scrollbar` to show the [Dialtone scrollbar](/components/scrollbar.md) when a menu has more items than fit, so people can see there are more below, also where the system hides scrollbars until you scroll. The menu's own markup doesn't change: there's no wrapper element. The scrollbar is created just after the menu first opens and fades in, so opening costs the same as without it. A menu with it doesn't bounce at its ends, so a wheel or swipe past its end in either direction doesn't scroll the page behind it.

<!-- @example {"exclude":{"reason":"Needs app.use(DtScrollbarDirective) and the overlayscrollbars stylesheet, which generated example apps don't set up yet, so the copy would show the native scrollbar.","owner":"Dialtone documentation maintainers"}} -->

```vue demo
<dt-dropdown navigation-type="arrow-keys" scrollbar max-height="160px">
  <template #anchor="anchorAttrs">
    <dt-button
      :aria-expanded="anchorAttrs['aria-expanded']"
      :aria-controls="anchorAttrs['aria-controls']"
      :aria-haspopup="anchorAttrs['aria-haspopup']"
    >
      Click to open
    </dt-button>
  </template>
  <template #list="{ close }">
    <dt-list-item role="menuitem" navigation-type="arrow-keys" @click="close">Copy link</dt-list-item>
    <dt-list-item role="menuitem" navigation-type="arrow-keys" @click="close">Rename</dt-list-item>
    <dt-list-item role="menuitem" navigation-type="arrow-keys" @click="close">Move to folder</dt-list-item>
    <dt-list-item role="menuitem" navigation-type="arrow-keys" @click="close">Duplicate</dt-list-item>
    <dt-list-item role="menuitem" navigation-type="arrow-keys" @click="close">Archive</dt-list-item>
    <dt-list-item role="menuitem" navigation-type="arrow-keys" @click="close">Share</dt-list-item>
    <dt-list-item role="menuitem" navigation-type="arrow-keys" @click="close">Download</dt-list-item>
    <dt-list-item role="menuitem" navigation-type="arrow-keys" @click="close">Print</dt-list-item>
    <dt-list-item role="menuitem" navigation-type="arrow-keys" @click="close">Pin to top</dt-list-item>
    <dt-list-item role="menuitem" navigation-type="arrow-keys" @click="close">Mark as unread</dt-list-item>
    <dt-list-item role="menuitem" navigation-type="arrow-keys" @click="close">Mute notifications</dt-list-item>
    <dt-list-item role="menuitem" navigation-type="arrow-keys" @click="close">Report</dt-list-item>
  </template>
</dt-dropdown>
```

The app needs the scrollbar directive and its stylesheet, set up as on the [Scrollbar page](/components/scrollbar.md#usage). Without either, the menu keeps its native scrollbar and the console gets one note per app saying what's missing. In a browser without scroll-driven animations the menu keeps its native scrollbar silently.

To turn it on for every DtDropdown in an app, provide the default once. A dropdown that sets `:scrollbar="false"` opts out.

```javascript
import { DtScrollbarDirective, DROPDOWN_SCROLLBAR_DEFAULT_KEY } from "@dialpad/dialtone/vue";
import "overlayscrollbars/overlayscrollbars.css";

app.use(DtScrollbarDirective);
app.provide(DROPDOWN_SCROLLBAR_DEFAULT_KEY, true);
```

The menus inside other components have it on by default: a DtSplitButton's, a DtFilterPill's with `useDropdown`, and the More menus of DtTabGroup and DtSegmentedControl. Set their `dropdownScrollbar` prop (a DtTabGroup's `overflowMenuProps.scrollbar`) to `false` to opt one out, or provide the default as `false` to turn it off for every menu that doesn't set its own; a component's own setting, or a dropdown's own `scrollbar`, still wins. DtSegmentedControl's More menu has no setting of its own: providing the default as `false` is its only opt-out.

### Opening on a row

Set `initialHighlightId` to the `id` of the row the menu starts on, such as the current choice. As the menu opens, that row takes the highlight and focus and scrolls into view, so the first frame already shows it. A pointer or key used after the menu opens wins over it, and every open starts on that row again, including one that begins while the last is still closing. Unset, the menu opens as it always did: on the first row for an arrow key, on none for a click. If no row has the id, it opens that way too. It applies with `navigationType="arrow-keys"` only, and it can name a disabled row, which takes focus as an arrow key would. A consumer `initialFocusElement` still decides where focus goes. Set it before or together with `open`: it is read when the menu opens.

```vue demo
<dt-dropdown navigation-type="arrow-keys" initial-highlight-id="starting-row-3">
  <template #anchor="anchorAttrs">
    <dt-button
      :aria-expanded="anchorAttrs['aria-expanded']"
      :aria-controls="anchorAttrs['aria-controls']"
      :aria-haspopup="anchorAttrs['aria-haspopup']"
    >
      Click to open
    </dt-button>
  </template>
  <template #list="{ close }">
    <dt-list-item id="starting-row-1" role="menuitem" navigation-type="arrow-keys" @click="close">Menu item 1</dt-list-item>
    <dt-list-item id="starting-row-2" role="menuitem" navigation-type="arrow-keys" @click="close">Menu item 2</dt-list-item>
    <dt-list-item id="starting-row-3" role="menuitem" navigation-type="arrow-keys" @click="close">Menu item 3</dt-list-item>
    <dt-list-item id="starting-row-4" role="menuitem" navigation-type="arrow-keys" @click="close">Menu item 4</dt-list-item>
  </template>
</dt-dropdown>
```

## Content mode

Dropdown content renders outside the DOM tree. Use the `contentMode` prop to apply color mode (invert, light, dark) to the positioned content. See [Positioned components](/components/mode-island.html#positioned-components) for details.

```vue demo
<dt-dropdown content-mode="invert" navigation-type="arrow-keys" placement="bottom-start">
  <template #anchor="anchorAttrs">
    <dt-button
      :aria-expanded="anchorAttrs['aria-expanded']"
      :aria-controls="anchorAttrs['aria-controls']"
      :aria-haspopup="anchorAttrs['aria-haspopup']"
      :size="200"
      kind="muted"
      importance="outlined"
    >
      Inverted dropdown
      <template #endIcon="{ iconSize }">
        <dt-icon-chevron-down :size="iconSize" />
      </template>
    </dt-button>
  </template>
  <template #list="{ close }">
    <dt-list-item role="menuitem" @click="close">Option 1</dt-list-item>
    <dt-list-item role="menuitem" @click="close">Option 2</dt-list-item>
    <dt-list-item role="menuitem" @click="close">Option 3</dt-list-item>
  </template>
</dt-dropdown>
<!-- @code -->
<dt-dropdown content-mode="invert">...</dt-dropdown>
<dt-dropdown content-mode="dark">...</dt-dropdown>
<dt-dropdown content-mode="light">...</dt-dropdown>
```

## Persistent menu choices

Menu radio choices require `menuitemradio` support in both ListItem and Dropdown, available in `@dialpad/dialtone` 10.12.0 and later.

The parent owns the committed sort order. Each radio row uses `selected` for its checkmark and `aria-checked`; arrows and typeahead move focus without changing that state. ListItemGroup supplies an optional heading inside the menu. Ordinary action rows can share the menu and keep `menuitem`.

<!-- @example {"id":"examples/docs/components/dropdown/persistent-menu-choices"} -->

```vue demo
<dt-dropdown>
  <template #anchor="anchorAttrs">
    <dt-button
      :aria-expanded="anchorAttrs['aria-expanded']"
      :aria-controls="anchorAttrs['aria-controls']"
      :aria-haspopup="anchorAttrs['aria-haspopup']"
    >
      Sort order
    </dt-button>
  </template>
  <template #list="{ close }">
    <dt-list-item-group heading="Sort order">
      <dt-list-item
        role="menuitemradio"
        navigation-type="arrow-keys"
        :selected="newestFirst"
        @click="newestFirst = true; close()"
      >
        Newest first
      </dt-list-item>
      <dt-list-item
        role="menuitemradio"
        navigation-type="arrow-keys"
        :selected="!newestFirst"
        @click="newestFirst = false; close()"
      >
        Oldest first
      </dt-list-item>
    </dt-list-item-group>
  </template>
</dt-dropdown>
<!-- @code -->
<script setup>
import { ref } from 'vue';
import { DtButton, DtDropdown, DtListItem, DtListItemGroup } from '@dialpad/dialtone-vue';

const newestFirst = ref(true);
</script>

<template>
  <dt-dropdown>
    <template #anchor="anchorAttrs">
      <dt-button
        :aria-expanded="anchorAttrs['aria-expanded']"
        :aria-controls="anchorAttrs['aria-controls']"
        :aria-haspopup="anchorAttrs['aria-haspopup']"
      >
        Sort order
      </dt-button>
    </template>
    <template #list="{ close }">
      <dt-list-item-group heading="Sort order">
        <dt-list-item
          role="menuitemradio"
          navigation-type="arrow-keys"
          :selected="newestFirst"
          @click="newestFirst = true; close()"
        >
          Newest first
        </dt-list-item>
        <dt-list-item
          role="menuitemradio"
          navigation-type="arrow-keys"
          :selected="!newestFirst"
          @click="newestFirst = false; close()"
        >
          Oldest first
        </dt-list-item>
      </dt-list-item-group>
    </template>
  </dt-dropdown>
</template>
```

### Multiple choices

Use this for a menu where you can turn several apps on and off. Each row is its own on/off switch.

A radio row is for picking one. A checkbox row lets you turn on as many as you like.

Give each row `role="menuitemcheckbox"`. Set `selected` to say whether it's on, and flip that value on `@click`. A click, Enter or Space does the same thing.

The menu stays open after each click, so people can change several rows. Escape or a click outside closes it. To close it from a row instead, get `close` from the list slot (`#list="{ close }"`) and call it in `@click`.

<!-- @example {"id":"examples/docs/components/dropdown/multiple-menu-choices"} -->

```vue demo
<dt-dropdown>
  <template #anchor="anchorAttrs">
    <dt-button
      :aria-expanded="anchorAttrs['aria-expanded']"
      :aria-controls="anchorAttrs['aria-controls']"
      :aria-haspopup="anchorAttrs['aria-haspopup']"
    >
      Apps
    </dt-button>
  </template>
  <template #list>
    <dt-list-item-group heading="Show apps">
      <dt-list-item
        role="menuitemcheckbox"
        navigation-type="arrow-keys"
        :selected="showCalendar"
        @click="showCalendar = !showCalendar"
      >
        Calendar
      </dt-list-item>
      <dt-list-item
        role="menuitemcheckbox"
        navigation-type="arrow-keys"
        :selected="showNotes"
        @click="showNotes = !showNotes"
      >
        Notes
      </dt-list-item>
      <dt-list-item
        role="menuitemcheckbox"
        navigation-type="arrow-keys"
        :selected="showTasks"
        @click="showTasks = !showTasks"
      >
        Tasks
      </dt-list-item>
    </dt-list-item-group>
  </template>
</dt-dropdown>
<!-- @code -->
<script setup>
import { ref } from 'vue';
import { DtButton, DtDropdown, DtListItem, DtListItemGroup } from '@dialpad/dialtone/vue';

const showCalendar = ref(true);
const showNotes = ref(false);
const showTasks = ref(false);
</script>

<template>
  <dt-dropdown>
    <template #anchor="anchorAttrs">
      <dt-button
        :aria-expanded="anchorAttrs['aria-expanded']"
        :aria-controls="anchorAttrs['aria-controls']"
        :aria-haspopup="anchorAttrs['aria-haspopup']"
      >
        Apps
      </dt-button>
    </template>
    <template #list>
      <dt-list-item-group heading="Show apps">
        <dt-list-item
          role="menuitemcheckbox"
          navigation-type="arrow-keys"
          :selected="showCalendar"
          @click="showCalendar = !showCalendar"
        >
          Calendar
        </dt-list-item>
        <dt-list-item
          role="menuitemcheckbox"
          navigation-type="arrow-keys"
          :selected="showNotes"
          @click="showNotes = !showNotes"
        >
          Notes
        </dt-list-item>
        <dt-list-item
          role="menuitemcheckbox"
          navigation-type="arrow-keys"
          :selected="showTasks"
          @click="showTasks = !showTasks"
        >
          Tasks
        </dt-list-item>
      </dt-list-item-group>
    </template>
  </dt-dropdown>
</template>
```

## Menu links

For a menu row that navigates, give the `menuitem` row `href` or `to`, and close the menu from `@click`. See [List item links](list-item.md#links) for how link rows behave.

## Logical visibility and controlled arrow keys

Set `:visibility-change-callback="handleVisibilityChange"` to receive the open boolean synchronously when logical visibility changes, before the animation completes. With initial `open=true`, the callback runs during creation, before mount; the menu exposes `aria-hidden="false"`. No callback means no logical notification. Dropdown does not declare or emit `open-change`, preserving existing DOM listeners and wrapper notifications.

The callback runs inside a synchronous Vue watcher. You can remove a modal while it is open or closing: unmounting releases its scroll lock, and other open overlays keep theirs. Removal skips the closing transition and focus restoration, so move focus to an element that remains. To let it close visibly first, request closure and remove it after the closing `opened(false)` notification. Logical `open=false` alone does not establish that the leave transition has completed. Separately, defer a direct `app.unmount()` with `nextTick` to avoid interrupting Vue's render during prop delivery.

`opened` and `update:open` report current completed transitions. Opening finishes initial focus before notifying listeners, so focus chosen by an `opened` listener is preserved. Stale completions do not notify. `open=null` emits no `update:open`.

With a boolean `open` prop, anchor arrows remain silent by default. Set `forwardAnchorArrowKeys` to forward ArrowUp/ArrowDown through `keydown` without automatically toggling. On a closed opted-in Dropdown, the consumer decides whether to open and whether to prevent the key's default action; the event continues to ancestor listeners. To start with focus on the first navigable row, accept opening synchronously in Dropdown's own emitted `keydown` callback. An ancestor DOM listener or a delayed update does not carry that focus guarantee. The callback also receives content key events, so check that the event target belongs to the anchor before requesting opening; closing-content arrows must not reopen the menu. Ignored arrows do not make a later pointer opening behave like a keyboard opening. Once open, normal Dropdown navigation and key prevention apply.

## Accessibility

The list wrapper uses `role="none"` to preserve the containing menu context. Use explicit `menuitem` rows for actions, `menuitemradio` for persistent single choices and `menuitemcheckbox` for on/off choices; `listitem` and listbox `option` rows are not Dropdown menu patterns. Hovering headings does not move menu focus or change checked state.

A screen reader visible only close button is added by default.

The dropdown surface has `role="menu"`; action rows use `menuitem`, persistent mutually exclusive choices use `menuitemradio` and on/off choices use `menuitemcheckbox`. See [W3C guidelines](https://www.w3.org/WAI/ARIA/apg/#menubutton) for more information.

### List

The positioned surface supplies `role="menu"`. Its `<ul role="none">` list wrapper adds no implicit list role between that menu and its rows. Use `menuitem` for actions, `menuitemradio` for persistent mutually exclusive choices and `menuitemcheckbox` for on/off choices; optional ListItemGroup headings keep their labelled `group` context. Use [List item](/components/list-item.md) for the row interactions.

### Focus & keyboard

A modal menu (the default) uses the focus trap directive, which needs `app.use(DtFocustrapDirective)` once in your app. Without it, Tab leaves the menu, and in development the console says so.

With `navigationType="arrow-keys"`, `UP` and `DOWN` move focus through the application rows. By default, `DOWN` on the last row wraps to the first row and `UP` on the first row wraps to the last. `HOME` focuses the first row and `END` focuses the last. Custom `onBeginningOfList` and `onEndOfList` callbacks replace the wrap at those boundaries. `A-Z` typeahead continues to cycle through application rows.

The built-in Close command is not part of arrow, `HOME` or `END` navigation. The visually hidden Close stays in the menu for screen reader users who can't press `ESC`, such as on touch devices. It has `tabindex="-1"`, so `TAB` skips it, and it stays visually hidden even if assistive technology moves focus onto it. If focus is on Close, `UP` returns to the last row and `DOWN` to the first. With `showCloseButton`, the visible Close stays a normal tabbable button.

Keyboard opening starts on the first application row, or on the row named by `initialHighlightId` ([Opening on a row](#opening-on-a-row)). An empty menu keeps focus on the menu itself, or on the visible Close with `showCloseButton`. `ESC` closes the menu and returns focus to the trigger. `ENTER` and `SPACE` activate the focused command. Activating Close does not emit an application-row `highlight` index or activate a row; existing row indexes and checked choices stay unchanged. Dismissal still clears the highlight with `-1`.

The shared keyboard-navigation mixin accepts a string or array of roles through `listItemRole`; its default remains `option`. Dropdown collects `menuitem`, `menuitemradio` and `menuitemcheckbox` in document order. Built-in ListItem IDs are generated and remain stable. Use `li` rows, or ListItem [link rows](list-item.md#links), for pointer-driven Dropdown navigation. A hand-authored `menuitemradio` or `menuitemcheckbox` must have a nonempty unique ID to participate; id-less radio and checkbox rows are excluded. Other non-`li` rows retain their existing pointer behavior: hover does not transfer menu focus or emit `highlight`. Headings and separators stay outside the navigable collection. Hovering an ID-bearing group heading clears the navigation highlight and emits `highlight(-1)` without moving focus or changing the checked choice. Hovering a ListItem with `disabled` moves the highlight to it but gives focus to the menu instead of the row, so no keyboard focus ring appears under the pointer and Enter can't activate a different row; the arrow keys continue from the hovered row. If the menu can't take focus (`content-tabindex` set to `null`), the hovered row takes focus instead, so its focus ring can appear. Opening with the keyboard focuses the first row even when it's a disabled ListItem, or the row named by `initialHighlightId` when it matches a row ([Opening on a row](#opening-on-a-row)). Setting `initial-focus-element` overrides both. Direct calls to the exported mixin's `setHighlightId` retain legacy behavior: a nonempty ID is stored even before its row renders; an unmatched ID in a rendered collection clears the highlighted index.

<script setup>
import { DtIconChevronDown } from '@dialpad/dialtone-icons/vue';
import { ref } from 'vue';

const newestFirst = ref(true);
const showCalendar = ref(true);
const showNotes = ref(false);
const showTasks = ref(false);

const items = [
  { name: 'Menu item 1', id: 1 },
  { name: 'Menu item 2', id: 2 },
  { name: 'Another menu item 1', id: 3 },
  { name: 'Menu item 3', id: 4 },
  { name: 'Another menu item 2', id: 5 },
];
</script>

## Vue API

<component-vue-api component-name="dropdown" :also-import="['dropdownseparator']" />
