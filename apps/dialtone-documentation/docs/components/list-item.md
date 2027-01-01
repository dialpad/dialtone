---
title: List item
description: Structured row for choices, navigation, or actions.
status: ready
thumb: true
storybook: https://dialtone.dialpad.com/vue/?path=/story/components-list-item--default
figma_url: https://www.figma.com/design/W58r5BkO8qTw3vem9YieJd/DT9-Component-Library--Rebrand-2025-?node-id=10732-69390
keywords: ["list element", "d-list-item", "DtListItem", "dt-list-item", "link row", "menu link"]
---

```vue demo-only
<!-- @class d-d-block -->
<ul>
  <dt-list-item navigation-type="tab">
    <template #start>
      <dt-icon-check size="300" />
    </template>
    <span>Default List Item</span>
    <template #subtitle>
      Description
    </template>
    <template #blockEnd>
      <dt-badge text="Label" />
    </template>
    <template #end>
      <dt-icon-external-link size="300" />
    </template>
  </dt-list-item>
</ul>
```

## Base style

A list item provides accessibility controls and common functionality. The component uses child components that provide styling and slots for different types of list items. If you want to create a custom list item you can pass a type "custom", which will let you define the structure of the content.

The default list item has 6 slots that can be used for the most common use cases, **start**, **end**, **default**, **subtitle**, **blockEnd** and **selected** slot. All of the slots are optional.

The **start** slot can contain content, such as an avatar, that will be positioned at the start (left in LTR) of the main content.

The **end** slot works the same way, but its contents are placed at the end (right in LTR) of the main slot.

The **default** slot contains the main content of the list item.

The **subtitle** slot can be used to display content below the default slot. The slot has smaller text size and lighter color than default slot.

The **blockEnd** (aka bottom) slot can be used to display content below the subtitle slot.

The **selected** slot is placed after the other content. When `selected=true`, it shows a checkmark in place of anything you pass to this slot.

```vue demo
<!-- @class d-d-block -->
<ul>
  <dt-list-item navigation-type="tab">
    <template #start>
      <dt-icon-check size="300" />
    </template>
    <span>Default List Item</span>
    <template #subtitle>
      Description
    </template>
    <template #blockEnd>
      <dt-badge text="Label" />
    </template>
    <template #end>
      <dt-icon-external-link size="300" />
    </template>
  </dt-list-item>
</ul>
```

## Roles and selection

Choose the role from the surrounding widget. A checkmark or `selected=true` never changes the role automatically.

| Context | ListItem role | State ownership |
| --- | --- | --- |
| Ordinary `ul` or `ol` | `listitem` (default) | `selected` shows a visual checkmark. |
| Action inside a Dropdown menu | `menuitem` | Activating performs an action. |
| Persistent, mutually exclusive choice inside a Dropdown menu | `menuitemradio` | The consumer sets `selected`; it controls both the checkmark and `aria-checked`. |
| Turn several things on and off in a Dropdown menu | `menuitemcheckbox` | You set `selected`. It shows the checkmark and sets `aria-checked`. |
| Choice inside a listbox, such as Combobox | `option` | Preserve the parent widget's selection and keyboard contract. |

A checkbox row is for something like a menu where you can turn several apps on and off. A radio row is for picking one; checkbox rows let you turn on as many as you like. Neither is a form input.

For radio rows, keep exactly one selected when the menu represents one committed choice. A checkbox row is either on or off, with no in-between state. Enter and Space each emit `click` once and don't scroll the page. Holding the key down doesn't toggle a checkbox row again. Moving keyboard or mouse highlight does not change `aria-checked`; activation requests the consumer's update. Only `option` rows carry `aria-selected`, which follows the keyboard or mouse highlight; `menuitem`, `menuitemradio` and `menuitemcheckbox` rows don't, because those roles don't support it. The highlight looks the same for every role.

Dropdown has full examples of [picking one](dropdown.md#persistent-menu-choices) and [turning several on and off](dropdown.md#multiple-choices), with the menu, an optional heading, and the click handlers. Listbox choices remain `option`, even when only one value can be selected. See also the [Menu Roles](https://dialtone.dialpad.com/vue/?path=/story/components-dropdown--menu-roles) and [Menu Checkboxes](https://dialtone.dialpad.com/vue/?path=/story/components-dropdown--menu-checkboxes) stories.

## Disabled

Set `disabled` on a row that can't be activated right now. The row renders `aria-disabled="true"` and the disabled style, and it doesn't emit `click` for pointer, Enter or Space, and cancels the native default. A disabled [link row](#links) renders without its destination, so no mouse button opens it. It still emits `keydown`, `mousemove` and `mouseleave`, and stays focusable and reachable with the arrow keys, Home, End and typeahead, so keyboard and screen reader users can find it and learn why it's unavailable. This follows the WAI-ARIA Authoring Practices guidance on [focusability of disabled controls](https://www.w3.org/WAI/ARIA/apg/practices/keyboard-interface/#focusabilityofdisabledcontrols), which keeps disabled menu items focusable. Use it on interactive rows (`menuitem`, `menuitemradio`, `menuitemcheckbox` or `option`), where assistive technology announces the state.

Put the reason in the `subtitle` slot, hide that text from the row's name with `aria-hidden`, and point `aria-describedby` at it. Interactive rows take their name from their content, so without `aria-hidden` the reason would be repeated in the name; `aria-describedby` still reads it as the description.

```vue demo
<!-- @class d-d-block -->
<ul>
  <dt-list-item navigation-type="tab">
    Rename
  </dt-list-item>
  <dt-list-item
    navigation-type="tab"
    disabled
    aria-describedby="list-item-disabled-reason"
  >
    Delete
    <template #subtitle>
      <span
        id="list-item-disabled-reason"
        aria-hidden="true"
      >Only the owner can delete this file</span>
    </template>
  </dt-list-item>
</ul>
```

The style comes from the `disabled` prop. A row that sets `aria-disabled` without the prop keeps its current look and still emits `click`. Don't combine the two: an `aria-disabled` attribute overrides the announced state, while the prop still controls the style and activation.

> [!WARNING] Parent-driven selection isn't gated
> `disabled` stops only the row's own `click`. A parent that selects by highlighted index, such as DtCombobox on Enter, doesn't check it, so that parent must skip unavailable rows itself.

## Links

Set `href` or `to` to make the row navigate. `href` renders an `<a>`, with `target` and `rel` when you set them. `to` renders a vue-router link and takes precedence over `href`; `replace` applies to it, and `target` and `rel` don't. These props mirror [DtButton's link props](button.md#navigation). Without vue-router installed, a `to` row renders without a destination and warns in development.

In a [Dropdown](dropdown.md) menu, give link rows `role="menuitem"` (or `menuitemradio` for the current choice of several) and close the menu from `@click`:

```vue demo
<dt-dropdown>
  <template #anchor="anchorAttrs">
    <dt-button
      :aria-expanded="anchorAttrs['aria-expanded']"
      :aria-controls="anchorAttrs['aria-controls']"
      :aria-haspopup="anchorAttrs['aria-haspopup']"
    >
      Help
    </dt-button>
  </template>
  <template #list="{ close }">
    <dt-list-item
      role="menuitem"
      navigation-type="arrow-keys"
      href="https://dialtone.dialpad.com"
      target="_blank"
      rel="noopener noreferrer"
      @click="close"
    >
      Dialtone documentation
    </dt-list-item>
    <dt-list-item
      role="menuitem"
      navigation-type="arrow-keys"
      href="https://github.com/dialpad/dialtone"
      target="_blank"
      rel="noopener noreferrer"
      @click="close"
    >
      Dialtone on GitHub
    </dt-list-item>
    <dt-list-item
      role="menuitem"
      navigation-type="arrow-keys"
      href="https://dialtone.dialpad.com/dialtone/whats-new/"
      disabled
      aria-describedby="list-item-links-release-notes-reason"
    >
      Release notes
      <template #subtitle>
        <span
          id="list-item-links-release-notes-reason"
          aria-hidden="true"
        >Available after the next release</span>
      </template>
    </dt-list-item>
  </template>
</dt-dropdown>
```

For client-side navigation, use `to` with a route location:

```vue code-only
<dt-list-item
  role="menuitem"
  navigation-type="arrow-keys"
  :to="{ name: 'settings' }"
  @click="close"
>
  Settings
</dt-list-item>
```

How a link row behaves:

- Enter and a click follow the link once and emit one `click`. Space emits `click` without navigating, as it does on any other row.
- `click` emits before a `to` row navigates, so calling `preventDefault()` in the handler cancels the navigation. Navigation also relies on the Enter keydown reaching the browser uncanceled: a parent that cancels Enter as it bubbles up from the row stops the link from opening, and no `click` emits.
- Clicks with a modifier key (Cmd, Ctrl, Shift or Alt) and middle clicks are left to the browser, such as opening the link in a new tab.
- A `to` row gets `aria-current="page"` and the router's exact-active class when its route is the current one, and the router's active class when the current route is it or one nested under it.
- With the default `listitem` role, a link row renders no role, so assistive technology announces a link; disabled, it has no destination, so it renders `role="link"`. In an ordinary list, put each link row inside an `li`.
- Don't put buttons, links or other interactive content inside a link row: an interactive element can't contain another one.
- Links aren't supported in [Combobox](combobox.md) lists, where `option` rows are chosen from the input.
- The row's link styling sits in a cascade layer, so an app's unlayered `a` styles (for example a global `a:visited` color) still apply to it, as they do to DtButton's link.

## Variants

### Custom list item

When `type` is set to "custom" the list item renders only the default slot, without the default layout or its styles. This type can be used when the list item has to support content that does not work with the default structure.

```vue demo
<!-- @class d-d-block -->
<ul>
  <dt-list-item
    navigation-type="tab"
    type="custom"
  >
    <dt-stack direction="row" align="start" justify="space-between" gap="500" class="d-py-100 d-px-150 d-pie-100">
      <dt-stack align="baseline" direction="row" gap="400">
        <dt-text
          variant="body-xs"
          tone="muted"
          datetime="10:00"
        >
          10:00
        </dt-text>
        <dt-text density="300" variant="body-md" tone="secondary">
          Custom list item example lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua
        </dt-text>
      </dt-stack>
      <dt-stack direction="row" gap="50">
        <dt-button
          :size="100"
          kind="muted"
          importance="clear"
          title="share"
        >
          <template #startIcon="{ iconSize }">
            <dt-icon-share
              :size="iconSize"
            />
          </template>
        </dt-button>
        <dt-button
          :size="100"
          kind="muted"
          importance="clear"
          title="star"
        >
          <template #startIcon="{ iconSize }">
            <dt-icon-star
              :size="iconSize"
            />
          </template>
        </dt-button>
        <dt-button
          :size="100"
          kind="muted"
          importance="clear"
          title="more"
        >
          <template #startIcon="{ iconSize }">
            <dt-icon-more-vertical
              :size="iconSize"
            />
          </template>
        </dt-button>
      </dt-stack>
    </dt-stack>
  </dt-list-item>
</ul>
```

## Vue API

<component-vue-api component-name="listitem" />

<script setup>
import {
  DtIconCheck,
  DtIconExternalLink,
  DtIconShare,
  DtIconStar,
  DtIconMoreVertical,
} from '@dialpad/dialtone-icons/vue';
</script>
