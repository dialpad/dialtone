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
| Focus the first element on open | `focusFirstElement()` | The directive does it when the trap activates (`initialFocus: 'auto'`, the default) |
| Focus a given element on open | `focusElementById('#name-input')` | `v-dt-focustrap="{ active: isOpen, initialFocus: '#name-input' }"` |
| Return focus on close | Your own code | The directive does it (`restoreFocus: true`, the default) |
| DtPopover and DtTabPanel methods | Inherited from the mixin | Deprecated delegates, removed in the next major version |

The directive finds focusable elements the way the mixin did, with one difference. When the first element is an unchecked radio, both prefer the checked radio of its group. An unchecked radio without a `name` is a group of its own, so the directive keeps it as the first element. The mixin skipped from it to a later checked control, including a checked checkbox with no `name`.

## Migration

Register the directive once, where you create your app:

```js
import { DtFocustrapDirective } from '@dialpad/dialtone-vue';

app.use(DtFocustrapDirective);
```

Then remove the mixin, its keydown handler and its focus calls, and put the directive on the container you were trapping focus in.

<div class="d-d-grid d-g-200 d-g-cols1 md:d-g-cols2">
<div>

**Before:**

```vue
<div
  v-if="isOpen"
  role="dialog"
  aria-label="Settings"
  @keydown="focusTrappedTabPress"
>
  <input id="name-input">
  <dt-button @click="isOpen = false">
    Close
  </dt-button>
</div>

<!-- mixins: [DtModalMixin], and on open: -->
<!-- await focusElementById('#name-input') -->
```

</div>
<div>

**After:**

```vue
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

<!-- No mixin and no focus calls. -->
```

</div>
</div>

The directive returns focus to the element that had it before the trap activated. The mixin didn't, so if your code moves focus itself on close, remove that code or set `restoreFocus: false`.

If you call `focusFirstElement`, `focusTrappedTabPress` or the mixin's other methods on a DtPopover or DtTabPanel through a template ref, move that code to the directive before the next major version, when the methods are removed. A modal DtPopover, or one with `focustrap`, already traps Tab and focuses its first element by itself.
