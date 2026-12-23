---
title: Migrating from DtModalMixin to v-dt-focustrap
description: DtModalMixin is deprecated. No Dialtone component uses it any more. Trap focus with the v-dt-focustrap directive instead.
keywords: ["DtModalMixin", "modal mixin", "focus trap", "v-dt-focustrap", "focusTrappedTabPress", "focusFirstElement", "deprecation"]
---

## TLDR

> [!WARNING] Deprecated, not removed
> `DtModalMixin` is deprecated. It still works, and it will be removed in the next major version. Trap focus with the `v-dt-focustrap` directive instead.

No Dialtone component uses the mixin any more. DtPopover and DtTabPanel used to, so their instances had its methods. They keep those methods as deprecated delegates until the next major version, so code that calls them through a template ref still works.

## What changed

| Task | Before (`DtModalMixin`) | After (`v-dt-focustrap`) |
| --- | --- | --- |
| Set up | `mixins: [DtModalMixin]` | `app.use(DtFocustrapDirective)` once in your app |
| Trap Tab and Shift+Tab | `@keydown="focusTrappedTabPress"` | `v-dt-focustrap="isOpen"` on the container |
| Focus the first element on open, with a Tab trap | `focusFirstElement()` | The directive does it when the trap activates (`initialFocus: 'auto'`, the default) |
| Focus the first element, no Tab trap | `focusFirstElement()` | Not the directive, which also traps Tab. Focus the element yourself ([see below](#focus-without-a-trap)) |
| Focus a given element on open, with a Tab trap | `focusElementById('#name-input')` | `v-dt-focustrap="{ active: isOpen, initialFocus: '#name-input' }"` |
| Focus a given element, no Tab trap | `focusElementById('#name-input')` | Not the directive. Focus the element yourself ([see below](#focus-without-a-trap)) |
| Return focus on close | Your own code | The directive does it (`restoreFocus: true`, the default) |
| DtPopover and DtTabPanel methods | Inherited from the mixin | Deprecated delegates, removed in the next major version |

The directive finds focusable elements the way the mixin did, with one difference. When the first element is an unchecked radio, both prefer the checked radio of its group. An unchecked radio without a `name` is a group of its own, so the directive keeps it as the first element. The mixin skipped from it to a later checked control, including a checked checkbox with no `name`.

## Migration

Register the directive once, where you create your app:

```js
import { DtFocustrapDirective } from '@dialpad/dialtone/vue';

app.use(DtFocustrapDirective);
```

Then remove the mixin, its keydown handler and its focus calls, and put the directive on the container you were trapping focus in.

<div class="d-d-grid d-g-200 d-g-cols1 md:d-g-cols2">
<div>

**Before:**

```vue
<script>
import { DtButton, DtModalMixin } from '@dialpad/dialtone/vue';

export default {
  components: { DtButton },
  mixins: [DtModalMixin],

  data () {
    return { isOpen: false };
  },

  methods: {
    async open () {
      this.isOpen = true;
      await this.focusElementById('#name-input');
    },
  },
};
</script>

<template>
  <div>
    <dt-button @click="open">
      Open settings
    </dt-button>
    <div
      v-if="isOpen"
      ref="dialog"
      role="dialog"
      aria-label="Settings"
      @keydown="focusTrappedTabPress($event, $refs.dialog)"
    >
      <input id="name-input">
      <dt-button @click="isOpen = false">
        Close
      </dt-button>
    </div>
  </div>
</template>
```

</div>
<div>

**After:**

```vue
<script setup>
import { ref } from 'vue';
import { DtButton } from '@dialpad/dialtone/vue';

const isOpen = ref(false);
</script>

<template>
  <div>
    <dt-button @click="isOpen = true">
      Open settings
    </dt-button>
    <div
      v-if="isOpen"
      v-dt-focustrap="{ active: isOpen, initialFocus: '#name-input' }"
      role="dialog"
      aria-label="Settings"
    >
      <input id="name-input">
      <dt-button @click="isOpen = false">
        Close
      </dt-button>
    </div>
  </div>
</template>
```

</div>
</div>

The directive returns focus to the element that had it before the trap activated. The mixin didn't, so if your code moves focus itself on close, remove that code or set `restoreFocus: false`.

The directive traps Tab for as long as it is active. `active: false` turns off the trap and the activation-time focus together, and `initialFocus: false` skips the focus but keeps the trap. If `initialFocus` is a selector that matches nothing, the directive focuses the container instead of the first element, which `focusElementById` used to do.

## Focus without a trap

Not every caller of `focusFirstElement` or `focusElementById` wants a trap. Code that sets focus once, on an ordinary tab panel or popover, and still lets users Tab out, should not move to the directive. Focus the element directly: put a template ref on it, wait for the render with `nextTick`, then call `focus()`.

`focusElementById` also fell back to the first focusable element when its target was missing. A ref call alone (`nameInput.value?.focus()`) does nothing in that case, so if a caller relies on the fallback, focus a ref on the first control or on the container (`tabindex="-1"`) instead, as the example does.

```vue
<script setup>
import { nextTick, ref } from 'vue';
import { DtButton } from '@dialpad/dialtone/vue';

const isEditing = ref(false);
const nameInput = ref(null);
const container = ref(null);

async function edit () {
  isEditing.value = true;
  await nextTick();
  // Without the fallback, a missing ref would focus nothing.
  (nameInput.value ?? container.value)?.focus();
}
</script>

<template>
  <div
    ref="container"
    tabindex="-1"
  >
    <dt-button @click="edit">
      Edit name
    </dt-button>
    <input
      v-if="isEditing"
      ref="nameInput"
      aria-label="Name"
    >
  </div>
</template>
```

Code that traps Tab (`focusTrappedTabPress`, or a dialog-like container) moves to the directive, as above.

## DtPopover and DtTabPanel template refs

If you call the mixin's methods on a DtPopover or DtTabPanel through a template ref, move that code before the next major version, when the methods are removed. Use the directive where you trap focus, and focus the element yourself where you only set focus once. A modal DtPopover, or one with `focustrap`, already traps Tab, and its `initialFocusElement` prop decides what it focuses when it opens. The default is `'first'`, the first focusable element. The prop also accepts `'dialog'`, an `#id` selector, an HTMLElement, and `'none'`, which a modal DtPopover does not support (it logs an error). If your code moved focus to a specific element, set `initialFocusElement` to it instead of dropping the call.
