---
title: Popover
description: Floating surface for supplemental content or controls.
status: ready
thumb: true
storybook: https://dialtone.dialpad.com/vue/?path=/story/components-popover--default
figma_url: https://www.figma.com/design/W58r5BkO8qTw3vem9YieJd/DT9-Component-Library--Rebrand-2025-?node-id=7298-20354
keywords: ["popup", "overlay", "floating", "d-popover", "DtPopover", "dt-popover", "flyout", "tooltip panel"]
combinator: DtPopover
---

## Usage

A Popover contains a dialog that will appear above other content when activated. It will always appear in a location relative to the anchor.
If you are looking for a dialog that does not display relative to the anchor, see [Modal](modal.md).
Some common examples of popover usage: dropdown list, emoji picker dialog, add comment dialog.
A popover can be modal or non-modal. Below are some guidelines on when to use a modal vs non-modal popover.

Your popover should be modal when:

- It contains scrollable content.
- It contains components that hold user input state (input, checkbox).

Your popover should be non-modal when:

- It is not scrollable.
- It contains only components that do not hold state (link, button).

`DtPopover` renders the `content` slot lazily when the popover opens. Binding a boolean with `:open` or `v-model:open` disables the anchor’s default toggle. To keep the anchor interactive, toggle the boolean yourself in its `@click` handler.

<dialtone-usage>
<template #do>

- Smaller sized dialogs that trigger on user activation of an anchor element.
- Dialogs that should be positioned relative to the anchor.
- Dialogs that contain interactive components.
</template>

<template #dont>

- Content that is displayed on hover. Instead, use a [Tooltip](tooltip.md).
- Dialogs that should be positioned in the center of the screen.
- Dialogs that are very large.
- Alerts.
</template>

</dialtone-usage>

### Logical visibility and transition events

Set `:visibility-change-callback="handleVisibilityChange"` to receive the open boolean synchronously when logical visibility changes. With initial `open=true`, the callback runs during creation, before mount; the visible dialog starts with `aria-hidden="false"`. Without a callback, no logical notification is sent. Popover does not declare or emit `open-change`, so existing custom DOM listeners keep their fallthrough behavior.

The callback runs inside a synchronous Vue watcher. You can remove a modal while it is open or closing: unmounting releases its scroll lock, and other open overlays keep theirs. Removal skips the closing transition and focus restoration, so move focus to an element that remains. To let it close visibly first, request closure and remove it after the closing `opened(false)` notification. Logical `open=false` alone does not establish that the leave transition has completed. Separately, defer a direct `app.unmount()` with `nextTick` to avoid interrupting Vue's render during prop delivery.

`opened` and `update:open` run after the current transition completes. Opening now finishes initial focus before notifying listeners, so an `opened` listener can choose another focus target without it being overwritten. An `initialFocusElement` HTMLElement must be inside the popover. `open=null` keeps internal trigger ownership and emits no `update:open`. Canceled transitions and stale asynchronous completions do not emit terminal state or restore obsolete focus.

A boolean `open` prop keeps default anchor toggling disabled. Anchor ArrowUp/ArrowDown are not forwarded by default. Set `forwardAnchorArrowKeys` to forward those keys through `keydown` without toggling; the consumer owns any resulting open request and default-key handling. [Dropdown](dropdown.md#logical-visibility-and-controlled-arrow-keys) preserves first-row keyboard focus when its own emitted `keydown` callback synchronously accepts an anchor-arrow opening request. With forwarding disabled, anchor-arrow handling retains its previous behavior.

Vue batches prop updates: a same-flush rewrite back to the prior value is unchanged and does not request reopening. To reopen after dismissal while a leave transition runs, deliver `false`, let that update flush, then deliver `true` on a later tick.

### Best practices

- Popovers should be fairly small. If you are looking for more of a full size dialog solution see [Modal](modal.md)
- Trigger using an anchor element, such as a button.
- Render the dialog at the body element.
- Focus the first interactive element within the dialog after it is opened.
- Close the dialog when ESC is pressed.
- Close non-modal dialogs if they are scrolled out of visibility.
- Leave the stacking level automatic unless the popover has to sit above something else. See [Z-index](#z-index).

## Opening and closing a popover

### Let DtPopover handle clicks

Leave `open` unset when the default behavior is enough. Clicking the anchor toggles the popover. Clicking outside it or pressing `Esc` closes it.

```vue demo
<dt-popover :modal="false">
  <template #anchor="{ attrs }">
    <dt-button v-bind="attrs">View hours</dt-button>
  </template>
  <template #content>
    <dt-text>Monday through Friday, 9 am to 5 pm.</dt-text>
  </template>
</dt-popover>
```

### Control the popover from the parent

Use `v-model:open` when the parent also needs to open or close the popover. Toggle the boolean in the anchor’s `@click` handler. When someone clicks outside or presses `Esc`, `DtPopover` emits `update:open` once the closing transition finishes, and your model returns to `false`.

```vue demo
<dt-popover v-model:open="isOpen" :modal="false">
  <template #anchor="{ attrs }">
    <dt-button v-bind="attrs" @click="isOpen = !isOpen">View details</dt-button>
  </template>
  <template #content>
    <dt-text>Calls go to voicemail after hours.</dt-text>
  </template>
</dt-popover>
<!-- @code -->
<script setup>
import { ref } from 'vue';
import { DtButton, DtPopover, DtText } from '@dialpad/dialtone/vue';

const isOpen = ref(false);
</script>

<template>
  <dt-popover v-model:open="isOpen" :modal="false">
    <template #anchor="{ attrs }">
      <dt-button v-bind="attrs" @click="isOpen = !isOpen">View details</dt-button>
    </template>
    <template #content>
      <dt-text>Calls go to voicemail after hours.</dt-text>
    </template>
  </dt-popover>
</template>
```

### Close an uncontrolled popover from the parent

If the parent only needs to close the popover, leave `open` unset and call `closePopover()` through a template ref. Here, `:modal="false"` keeps **Close help** clickable, and `:close-on-click="false"` keeps other outside clicks from closing the popover.

```vue demo
<dt-stack direction="row" gap="200">
  <dt-popover ref="helpPopover" :modal="false" :close-on-click="false">
    <template #anchor="{ attrs }">
      <dt-button v-bind="attrs">Show help</dt-button>
    </template>
    <template #content>
      <dt-text>Press Esc to close this popover.</dt-text>
    </template>
  </dt-popover>
  <dt-button @click="helpPopover?.closePopover()">Close help</dt-button>
</dt-stack>
<!-- @code -->
<script setup>
import { ref } from 'vue';
import { DtButton, DtPopover, DtStack, DtText } from '@dialpad/dialtone/vue';

const helpPopover = ref(null);
</script>

<template>
  <dt-stack direction="row" gap="200">
    <dt-popover ref="helpPopover" :modal="false" :close-on-click="false">
      <template #anchor="{ attrs }">
        <dt-button v-bind="attrs">Show help</dt-button>
      </template>
      <template #content>
        <dt-text>Press Esc to close this popover.</dt-text>
      </template>
    </dt-popover>
    <dt-button @click="helpPopover?.closePopover()">Close help</dt-button>
  </dt-stack>
</template>
```

## Variants and examples

### Popover - modal

```vue demo
<example-popover modal />
<!-- @code -->
<dt-popover>
  <template #anchor>
    <dt-button>
       View popover
    </dt-button>
  </template>
  <template
    #content="{ close }"
  >
    <div>
      <p class="d-mbe-50">
        This is content rendered within the popover.
      </p>
      <dt-button
        @click="close"
      >
        Button
      </dt-button>
    </div>
  </template>
</dt-popover>
```

### Popover - non modal

```vue demo
<example-popover />
<!-- @code -->
<dt-popover
  :modal="false"
>
  <template #anchor>
    <dt-button>
      View popover
    </dt-button>
  </template>
  <template
    #content="{ close }"
  >
    <div>
      <p class="d-mbe-50">
        This is content rendered within the popover.
      </p>
      <dt-button
        @click="close"
      >
        Button
      </dt-button>
    </div>
  </template>
</dt-popover>
```

### With header - modal

```vue demo
<example-popover modal header>
  <template #content>
    <div class="d-mbe-100">Lorem ipsum dolor sit amet, consectetur adipisicing elit. Consequuntur delectus distinctio id iure labore, maiores mollitia reprehenderit sunt tempore veritatis. Aliquam delectus earum ex, expedita ipsam nobis obcaecati quibusdam repudiandae. Lorem ipsum dolor sit amet, consectetur adipisicing elit. Consequuntur delectus distinctio id iure labore, maiores mollitia reprehenderit sunt tempore veritatis. Aliquam delectus earum ex, expedita ipsam nobis obcaecati quibusdam repudiandae.<br></div>
  </template>
</example-popover>
<!-- @code -->
<dt-popover>
  <template #anchor>
    <dt-button>
      View popover
    </dt-button>
  </template>
  <template #headerContent>
    <div class="d-w100p">
      This is the header
    </div>
  </template>
  <template
    #content="{ close }"
  >
    <div>
      <div class="d-mbe-100">
        Lorem ipsum dolor sit amet, consectetur adipisicing elit. Consequuntur delectus distinctio id iure labore, maiores mollitia reprehenderit sunt tempore veritatis. Aliquam delectus earum ex, expedita ipsam nobis obcaecati quibusdam repudiandae. Lorem ipsum dolor sit amet, consectetur adipisicing elit. Consequuntur delectus distinctio id iure labore, maiores mollitia reprehenderit sunt tempore veritatis. Aliquam delectus earum ex, expedita ipsam nobis obcaecati quibusdam repudiandae.<br>
      </div>
      <dt-button
        @click="close"
      >
        Button
      </dt-button>
    </div>
  </template>
</dt-popover>
```

### With footer - modal

```vue demo
<example-popover modal footer>
  <template #content>
    <div class="d-mbe-100">Lorem ipsum dolor sit amet, consectetur adipisicing elit. Consequuntur delectus distinctio id iure labore, maiores mollitia reprehenderit sunt tempore veritatis. Aliquam delectus earum ex, expedita ipsam nobis obcaecati quibusdam repudiandae. Lorem ipsum dolor sit amet, consectetur adipisicing elit. Consequuntur delectus distinctio id iure labore, maiores mollitia reprehenderit sunt tempore veritatis. Aliquam delectus earum ex, expedita ipsam nobis obcaecati quibusdam repudiandae.<br></div>
  </template>
</example-popover>
<!-- @code -->
<dt-popover>
  <template #anchor>
    <dt-button>
      View popover
    </dt-button>
  </template>
  <template
    #content="{ close }"
  >
    <div>
      <div class="d-mbe-100">
        Lorem ipsum dolor sit amet, consectetur adipisicing elit. Consequuntur delectus distinctio id iure labore, maiores mollitia reprehenderit sunt tempore veritatis. Aliquam delectus earum ex, expedita ipsam nobis obcaecati quibusdam repudiandae. Lorem ipsum dolor sit amet, consectetur adipisicing elit. Consequuntur delectus distinctio id iure labore, maiores mollitia reprehenderit sunt tempore veritatis. Aliquam delectus earum ex, expedita ipsam nobis obcaecati quibusdam repudiandae.<br>
      </div>
      <dt-button
        @click="close"
      >
        Button
      </dt-button>
    </div>
  </template>
  <template #footerContent>
    <div class="d-w100p">
      This is the footer
    </div>
  </template>
</dt-popover>
```

### Fallback placements

The popover uses [headless-tippy](https://atomiks.github.io/tippyjs/v6/headless-tippy/) and
[popper](https://popper.js.org/docs/v2/modifiers/flip/), if the popover opens in a placement where it will
be clipped, it will move to a new position. It will do this automatically by default, but if you want to
manually specify which position it will move to in what order you can do so via the `fallbackPlacements` prop.

```vue demo
<example-popover :fallback-placements="['top']" button-text="Fallback placement: top" />
<!-- @code -->
<dt-popover
  :fallback-placements="[`top`]"
>
  <template #anchor>
    <dt-button>
       fallback placement: top
    </dt-button>
  </template>
  <template
    #content="{ close }"
  >
    <div>
      <p class="d-mbe-50">
        This is content rendered within the popover.
      </p>
      <dt-button
        @click="close"
      >
        Button
      </dt-button>
    </div>
  </template>
</dt-popover>
```

### Padding

Padding options for the popover content are provided via size classes "small", "medium" or "large" in order to standardize the look of the popover content between usages. To remove the padding from the content, you can pass "none". Setting none will also allow you to set custom padding via utility classes (Ex: you only want padding on the left.).

```vue demo
<example-popover padding="small" />
<!-- @code -->
<dt-popover
  padding="small"
>
  <template #anchor>
    <dt-button>
       View popover
    </dt-button>
  </template>
  <template
    #content="{ close }"
  >
    <div>
      <p class="d-mbe-50">
        This is content rendered within the popover.
      </p>
      <dt-button
        @click="close"
      >
        Button
      </dt-button>
    </div>
  </template>
</dt-popover>
```

### Z-index

A popover sets its own stacking level: `popover`, or `modal-element` when it's modal, when a modal is open, or when its anchor is inside an element with the `d-zi-drawer` class. A [DtBox](/components/box.md) with `zIndex="drawer"` doesn't raise popovers on its own. Set `zIndex` when it has to sit above something else. It takes the [DtBox](/components/box.md) `zIndex` names from `popover` up: `popover`, `tooltip`, `drawer`, `modal`, `modal-element` and `notification`.

Popovers declared and anchored inside its content open above it, so they don't need the prop. Tooltips on its content, `v-dt-tooltip` included, open above it. A modal popover below `modal-element` can end up under its own overlay. While a modal popover inside a raised one is open, the raised one drops just under that popover's overlay. A rich text editor's suggestion lists don't follow `zIndex`; they stay at `modal-element`. Inside a modal or other `<dialog>`, the level only orders it within that dialog.

```vue demo
<dt-stack gap="100" align="start">
  <dt-popover z-index="notification" placement="bottom-start" :modal="false">
    <template #anchor="{ attrs }">
      <dt-button v-bind="attrs" importance="outlined">Open above the panel</dt-button>
    </template>
    <template #content>
      <dt-popover placement="right-start" :modal="false">
        <template #anchor="{ attrs }">
          <dt-button v-bind="attrs">Nested popover</dt-button>
        </template>
        <template #content>
          <dt-text as="p">This one has no <code>zIndex</code> and still opens on top.</dt-text>
        </template>
      </dt-popover>
    </template>
  </dt-popover>
  <dt-box position="relative" z-index="drawer" surface="secondary" border-width="100" border-color="default" padding="500" padding-block-start="800">
    <dt-text as="p">This panel is at the <code>drawer</code> level.</dt-text>
  </dt-box>
</dt-stack>
<!-- @code -->
<dt-popover z-index="notification" placement="bottom-start" :modal="false">
  <template #anchor="{ attrs }">
    <dt-button v-bind="attrs">Open above the panel</dt-button>
  </template>
  <template #content>
    <dt-popover placement="right-start" :modal="false">
      <template #anchor="{ attrs }">
        <dt-button v-bind="attrs">Nested popover</dt-button>
      </template>
      <template #content>
        <dt-text as="p">This one has no zIndex and still opens on top.</dt-text>
      </template>
    </dt-popover>
  </template>
</dt-popover>
<dt-box position="relative" z-index="drawer" surface="secondary" padding="500">
  <dt-text as="p">This panel is at the drawer level.</dt-text>
</dt-box>
```

### Force close all opened instances

When the popover is open, it will attach an event listener into the window object, so you can close the instances dispatching the `dt-popover-close` event in the window object:

```js
const e = new Event('dt-popover-close');
window.dispatchEvent(e);
```

### Scrollbar

Set `scrollbar` to show the [Dialtone scrollbar](/components/scrollbar.md) on the content region when it overflows. There's no wrapper element: the content region scrolls itself. The scrollbar is created just after the popover first opens and fades in, and only once the content overflows. While `scrollbar` is on, the content region doesn't bounce at its ends, so scrolling past its end in either direction doesn't scroll the page behind it. It needs the same setup as the scrollbar directive; without it the native scrollbar stays, with one note per app in the console. In a browser without scroll-driven animations the native scrollbar stays silently. Creating it can move the content's children out and back, so an `iframe` in the content can reload once, then; removing it moves nothing. [DtDropdown](/components/dropdown.md#with-the-dialtone-scrollbar) passes its own `scrollbar` prop and the app default through.

```vue code-only
<dt-popover scrollbar max-height="160px">
  <template #anchor="{ attrs }">
    <dt-button v-bind="attrs">Open</dt-button>
  </template>
  <template #content>
    <dt-stack gap="400">
      <dt-text as="p">Popover content that is taller than the popover's max height.</dt-text>
      <dt-text as="p">The Dialtone scrollbar shows once the popover has opened, so people can see there is more below.</dt-text>
      <dt-text as="p">Scroll to read the rest.</dt-text>
      <dt-text as="p">More content.</dt-text>
      <dt-text as="p">The end.</dt-text>
    </dt-stack>
  </template>
</dt-popover>
```

## Content mode

Popover content renders outside the DOM tree. Use the `contentMode` prop to apply color mode (invert, light, dark) to the positioned content. See [Positioned components](/components/mode-island.html#positioned-components) for details.

```vue demo
<dt-popover content-mode="invert" placement="bottom-start" dialogClass="d-w-350">
  <template #anchor>
    <dt-button :size="200" kind="muted" importance="outlined">Inverted popover</dt-button>
  </template>
  <template #content="{ close }">
    <dt-text as="p">This Popover's content is in the <dt-text>inverted</dt-text> mode.</dt-text>
  </template>
</dt-popover>
<!-- @code -->
<dt-popover content-mode="invert">...</dt-popover>
<dt-popover content-mode="dark">...</dt-popover>
<dt-popover content-mode="light">...</dt-popover>
```

## Accessibility

When `role="menu"`, Popover omits `aria-modal` and gives its built-in Close command `role="menuitem"`, for both the visually hidden button and `showCloseButton`. Close remains a native button with the same label, placement, activation, dismissal timing and focus restoration. In a menu, the visually hidden Close also gets `tabindex="-1"`, so it stays out of the `TAB` sequence while screen reader users can still reach and activate it. The `showCloseButton` Close stays tabbable. [Dropdown](dropdown.md) keeps Close out of arrow navigation: arrows wrap between the first and last application rows, and typeahead still targets application rows. A standalone Popover with custom menu content does not automatically manage arrow navigation for that content.

This menu-specific behavior does not establish complete ARIA menu-pattern conformance. Existing Tab and focus-trap behavior remains, and consumer-provided header, footer and content controls need their own appropriate semantics. Verify menu announcements, Close discovery and activation, cancellation and returned focus with assistive technology; automated checks alone do not establish accessibility. Other popup roles retain their existing behavior.

Initially open Popovers expose their visible content to accessibility APIs. This also makes the options in opened ComboboxWithPopover and ComboboxMultiSelect lists reachable, because those components create an already-open Popover. Opened-state accessibility checks can now reveal existing outer-listbox role, naming, close-control and `aria-modal` issues that were previously hidden.

If your popover is modal, please see the accessibility section of this page regarding "focus trapping": [Modal Accessibility](/components/modal.md#accessibility). The same rules will apply here if your popover is modal.

Popovers are modal by default. A modal popover, or one with `focustrap`, needs `app.use(DtFocustrapDirective)` once in your app. Without it, Tab leaves the popover, a non-modal one with `focustrap` doesn't return focus when it closes, and in development the console says so.

Popovers, in their current implementation, are accessible when used as interactive components. Content will be read to screen reader users, and the popover markup by is appended to the `<body>`.

There are a few important considerations to ensure popover controls are accessible:

- The popover content will have a generic role of "dialog" ( "menu" and "listbox" are also possible roles as well).
- On open, focus will be transferred to the first focusable element within the popover, after close the triggering element will be focused.
- A screen reader visible only close button is added by default when setting the `showCloseButton` prop to `false`.

<component-accessible-table component-name="popover"/>

### Anchor

The anchor element that activates the popover should be fully accessible by keyboard. The easiest way to do this is by using an element like an `DtButton` that is already accessible. The user should also be able to close the popover content using the `ESC` key for most ARIA roles.

There are some required ARIA attributes for the anchor element (such as `aria-expanded` set based on `open` and `aria-haspopup` that matches the `role`). To make this as straightforward as possible, these ARIA attributes are passed with the correct values as the `attrs` slot-scope to the anchor slot. Applying them is as simple as using `v-bind`:

```vue
<template #anchor="{ attrs }">
  <dt-button v-bind="attrs">I'm accessible now!</dt-button>
</template>
```

By default, the dialog content will be labeled by the entire anchor element. To change this, you can do one of 2 things:

- Pass `aria-label`, which is the text label that will be applied to the dialog content.
- Pass `aria-labelledby`, which is an ID of the element that should be used as the descriptive label.

When you supply `aria-label` without `aria-labelledby`, the dialog’s computed accessible name now comes from `aria-label`. Previously, an unintended `aria-labelledby="false"` could resolve to an anchor with `id="false"` and name the dialog from that anchor instead. Both generated attributes are now omitted in this case. An explicit `aria-labelledby` continues to use the supplied ID and takes precedence over `aria-label`. Dropdown shares this naming behavior through Popover.

### Keyboard support

The below keyboard functionality is automatically implemented when using the popover component:

- The user can dismiss the popover pressing the `ESC` key, after that the focus will be returned to the element that launched it.
- The user can traverse focusable elements using the `TAB` key. If the popover has a defined header, the focus will be moved to the header buttons after the last focusable element inside content's container.

Additionally you must use the "initialFocusElement" prop to set which element is initially focused when the popover opens. You can set this to "first" to focus the first focusable element, "dialog" to focus the dialog itself, a string starting with '#' to focus an element by id within the dialog or you may pass in an HTMLElement directly. If set to "none" the focus will remain on the anchor, however this is invalid behavior if the popover is modal.

## References

- [tippyjs](https://atomiks.github.io/tippyjs/)
- [popper.js](https://popper.js.org/)
- [Apple. Human Interface Guidelines](https://developer.apple.com/design/human-interface-guidelines/ios/views/popovers/)
- [Spectrum. Accessibility overlay trigger](https://react-spectrum.adobe.com/react-aria/useOverlayTrigger.html)
- [Slack Design. Accessibility, a powerful design tool](https://slack.design/articles/accessibility-a-powerful-design-tool/)

<script setup>
  import ExamplePopover from '@exampleComponents/ExamplePopover.vue';
  import { ref } from 'vue';

  const isOpen = ref(false);
  const helpPopover = ref(null);
</script>

## Vue API

<component-vue-api component-name="popover" />

## Classes

Popover must contain an anchor and content element. d-modal--transparent can be used as a sibling before the popover container if you wish to make the popover modal.

<component-class-table component-name="popover" />
