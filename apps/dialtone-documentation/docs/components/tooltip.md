---
title: Tooltip
status: ready
thumb: true
description: Brief helper text shown when an element receives hover or focus.
storybook: https://dialtone.dialpad.com/vue/?path=/story/components-tooltip--default
figma_url: https://www.figma.com/design/W58r5BkO8qTw3vem9YieJd/DT9-Component-Library--Rebrand-2025-?node-id=261-0
keywords: ["hint", "help text", "d-tooltip", "DtTooltip", "dt-tooltip"]
---

```vue demo-only
<dt-button v-dt-tooltip="`Simple tooltip`">Hover me</dt-button>
```

## Tooltip as a directive

### Usage

#### Default

Default tooltip directive uses top as default placement

```vue demo
<dt-button v-dt-tooltip="`Tooltip text`">Hover me</dt-button>
```

#### With placement

It's possible to change the tooltip default placement with directive arguments, possible values: bottom, bottom-start, bottom-end, right, right-start, right-end, left, left-start, left-end, top, top-start, top-end.

<!-- @example {"key":"placement"} -->

```vue demo
<dt-button v-dt-tooltip:bottom-start="`Tooltip text`">Placeholder button</dt-button>
```

#### With object syntax

It's possible to change any property of the tooltip with object syntax. Object syntax also accepts `showArrow: false` to hide the tooltip arrow and `enterDelay` to change the hover wait.

<!-- @example {"key":"options"} -->

```vue demo
<dt-button v-dt-tooltip="{ message: 'Tooltip text', placement: 'bottom-start', delay: false }">Placeholder button</dt-button>
```

#### Content mode

Tooltip content renders outside the DOM tree via Tippy.js. Use the `contentMode` modifier or object property to apply a color mode to the tooltip content. See [Positioned components](/components/mode-island.html#positioned-components) for details.

<!-- @example {"key":"inverted"} -->

```vue demo
<!-- @wrapper -->
<!-- @bg d-bgc-contrast d-py-800 -->
<dt-stack direction="row" gap="100">
  <dt-button v-dt-tooltip.invert="`Tooltip`">Invert via modifier</dt-button>
  <dt-button v-dt-tooltip="{ message: 'Tooltip', contentMode: 'invert' }">Invert via object</dt-button>
</dt-stack>
```

### Import

Import the directive from dialtone-vue

```javascript
import { DtTooltipDirective } from "@dialpad/dialtone-vue";
```

Install the directive into vue instance

```javascript
Vue.use(DtTooltipDirective);
```

## Tooltip as a component

A tooltip shows brief help on hover or keyboard focus.

To explain why a `DtButton` is disabled, anchor the tooltip to a wrapper such as a `<span>`. Give the wrapper a Tab stop only while disabled and expose the action's name and disabled state.

For tooltips needed in both states, anchor to the keyboard focus target. `DtTooltip` binds its anchor on mount. Replace the instance if the anchor changes.

When the button changes state, move focus to the new target only if the previous one held it.

While the button is disabled, give the wrapper `tabindex="0"`, `role="button"`, an accessible name matching the action, and `aria-disabled="true"`. If the wrapper stays rendered when the button is enabled, remove those attributes so the button is the only Tab stop. When enabling the button, remove `aria-hidden="true"` from it before moving focus to it.

Use the button's native `disabled` attribute to prevent activation. Native disabled buttons are skipped during keyboard navigation, and browsers may suppress mouse events on them. A focusable wrapper lets the tooltip respond to hover and keyboard focus. For keyboard focus, `DtTooltip` checks `:focus-visible` on the anchor itself.

The [disabled Button example](./button.md#disabled) applies `v-dt-tooltip` to the wrapper and uses the visible button text as the wrapper's accessible name. The inner button uses `disabled` and `aria-hidden="true"` because the wrapper already conveys the action's name and state.

A tooltip has two slots:

1. **the anchor** required slot
2. **the default** slot (which could be replaced with prop message)

### Base styles

```vue demo
<dt-tooltip message="tooltip">
  <template #anchor>
    <dt-button>
      Hover me
    </dt-button>
  </template>
</dt-tooltip>
```

### Without arrow

Set `showArrow` to `false` to hide the tooltip arrow.

```vue demo
<dt-tooltip
  :show-arrow="false"
  :message="i18n.$t('DIALTONE_TOOLTIP_WITHOUT_ARROW_MESSAGE')"
>
  <template #anchor>
    <dt-button>
      {{ i18n.$t('DIALTONE_TOOLTIP_WITHOUT_ARROW_LABEL') }}
    </dt-button>
  </template>
</dt-tooltip>
<!-- @code -->
<dt-tooltip
  :show-arrow="false"
  message="Tooltip without an arrow"
>
  <template #anchor>
    <dt-button>
      Without Arrow
    </dt-button>
  </template>
</dt-tooltip>
```

### Enter delay

Hover shows the tooltip after 300 ms. Set `enterDelay` to a number of milliseconds to change it. DtHovercard has a
prop with the same name and default. Use a number from 0 to 2147483647. Null, NaN, a negative number or a larger one
is ignored and the default of 300 is used instead. `delay` set to `false` still shows the tooltip at once, and keyboard
focus always does. A tooltip the pointer reaches while moving along neighbors still skips the delay, as described
under Accessibility.

```vue demo
<dt-tooltip message="Tooltip text" :enter-delay="500">
  <template #anchor>
    <dt-button>Hover me</dt-button>
  </template>
</dt-tooltip>
```

### Placement

```vue demo
<example-tooltip-directions :directions="directions" />
<!-- @code -->
<dt-tooltip
  message="This is a simple tooltip. The tooltip can be positioned in different directions."
  :placement="placement"
>
  <template #anchor>
    <dt-button>
      {{ placement }}
    </dt-button>
  </template>
</dt-tooltip>
```

### External anchor

```vue demo
<dt-button
  id="external-tooltip-anchor"
  importance="outlined"
>
  External anchor
</dt-button>
<dt-tooltip
  external-anchor="#external-tooltip-anchor"
>
  This is a tooltip with external anchor
</dt-tooltip>
```

### Fallback placements

The tooltip uses [headless-tippy](https://atomiks.github.io/tippyjs/v6/headless-tippy/) and
[popper](https://popper.js.org/docs/v2/modifiers/flip/), if the tooltip opens in a placement where it will
be clipped, it will move to a new position. It will do this automatically by default, but if you want to
manually specify which position it will move to in what order you can do so via the fallbackPlacements prop.

### Content mode

Tooltip content renders outside the DOM tree via Tippy.js. Use the `contentMode` prop to apply a color mode to the tooltip content. See [Positioned components](/components/mode-island.html#positioned-components) for details.

```vue demo
<!-- @bg d-bgc-contrast -->
<dt-tooltip content-mode="invert" message="Inverted tooltip">
  <template #anchor>
    <dt-button>
      Inverted
    </dt-button>
  </template>
</dt-tooltip>
<!-- @code -->
<dt-tooltip content-mode="invert|dark|light" message="Tooltip">
  <template #anchor>
    <dt-button>
      Anchor
    </dt-button>
  </template>
</dt-tooltip>
```

## Accessibility

Reads out the tooltip content as a supplementary description for its trigger when the trigger is focused.
See also [wai aria practices 1.1](https://www.w3.org/TR/wai-aria-practices-1.1/#tooltip).

### Anchor

The anchor element that activates the tooltip should be fully accessible by keyboard. The easiest way to do this is by
using an element like an `DtButton` that is already accessible.

While the tooltip shows, DtTooltip sets `aria-describedby` on the anchor, so screen readers read the tooltip as the
anchor's description. It is a description, not a name: an icon-only anchor still needs its own `aria-label`.

The pointer can move from the anchor onto the tooltip, and the tooltip stays open while the pointer is on it.
This lets people who zoom in read the whole message.

After the pointer leaves the anchor or the tooltip, it stays open for `leaveDelay` milliseconds (default 100) so the
pointer can cross the gap between them. Use a number from 0 to 2147483647. Null, NaN, a negative number or a larger
one is ignored and the default of 100 is used instead. The `delay` prop does not skip it. Pressing `ESC` or moving
focus away still closes the tooltip at once, and a controlled tooltip (`open` set) ignores it.

Only one tooltip is open at a time. When hover or keyboard focus opens a tooltip, any other open one closes, and it
does not reopen when the new one closes. A tooltip that is still waiting out its delay stays closed if another one
opens first. When the pointer leaves an open tooltip, a neighbor that it reaches during the leave delay waits: it
opens when the first tooltip closes, or after 300 ms, whichever comes first. If the pointer
moves on first, for example to the first tooltip's bubble, the neighbor stays closed. Tooltips controlled by the
`open` prop are left out: they stay open while others open, and opening them closes nothing.

Moving along a toolbar doesn't wait at every button. A tooltip the pointer reaches while another is waiting out its
leave delay skips the hover delay, waits for that one to close as described above, and shows with no fade. After the
pointer moves off a tooltip and it closes, the next tooltip the pointer reaches within 300 ms shows at once, with no
fade. Closing a tooltip with Escape or by moving focus away doesn't start this window, and a tooltip opened by
keyboard focus still fades in. Escape on an open tooltip also ends a window that's running. Moving the pointer off
a tooltip that keyboard focus opened doesn't skip the next tooltip's delay.

### Focus & keyboard

Keyboard focus shows the tooltip at once, without the hover delay. This holds when the element that takes focus is
the first element in the anchor slot, which is the one the tooltip checks. On buttons and links, focus that comes from
a mouse click does not show it. Text inputs also match `:focus-visible` when clicked, so clicking into an input shows
the tooltip at once too. If focus lands on an element nested deeper in the slot, the tooltip does not show on focus.
You are encouraged to consult the ARIA documentation for the particular role.

Pressing `Esc` closes a visible tooltip wherever focus is. The tooltip marks the key press as handled
(`preventDefault`) but does not stop it, so other `Esc` handlers on the page still run on the same press.
Components that check for a handled key, like `DtModal`, keep their state on that first press and close on the next
one. Handlers that do not check, such as those in `DtCombobox` and `DtPopover`, close on the same press.
While an input method is composing text, `Esc` is left alone.

With the `open` prop, the parent decides: `Esc` is a request, sent as `update:open` with `false` once per opening, and
the tooltip stays as the parent leaves it. If the parent closes it, `update:open` with `false` is emitted again when
the hide completes, as for every controlled close.

The tooltip fades in and out. When the operating system asks for reduced motion, it appears and disappears without the fade.

<component-accessible-table component-name="tooltip" />

<script setup>
import { inject } from 'vue';
import { DialtoneLocalization } from '@dialpad/dialtone-vue';
import ExampleTooltipDirections from '@exampleComponents/ExampleTooltipDirections.vue';

const dialtoneConstants = inject('dialtoneConstants', {});
const directions = dialtoneConstants.TOOLTIP_DIRECTIONS;
const i18n = new DialtoneLocalization();
</script>

## Vue API

<component-vue-api component-name="tooltip" />

## Classes

<component-class-table component-name="tooltip" />
