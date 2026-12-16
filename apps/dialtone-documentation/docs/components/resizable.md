---
title: Resizable
description: Layout primitive for adjustable panels and split views.
keywords: ["resize", "split pane", "panel", "drag handle", "DtResizable", "dt-resizable"]
status: beta
thumb: true
storybook: https://dialtone.dialpad.com/vue/?path=/story/components-resizable--default
---

## Usage

The resizable component splits a container into adjustable panels separated by draggable handles. It works well for sidebar layouts, split-view editors, and any interface where users should control how space is distributed.

```vue code-only
<dt-resizable>
  <dt-resizable-panel> ... </dt-resizable-panel>
  <dt-resizable-handle />
  <dt-resizable-panel> ... </dt-resizable-panel>
</dt-resizable>
```

## Examples

### Two panels

```vue demo
<example-resizable />
<!-- @code -->
<dt-box block-size="400" inline-size="100p">
  <dt-resizable>
    <dt-resizable-panel id="sidebar" initial-size="25p">
      Sidebar
    </dt-resizable-panel>
    <dt-resizable-handle />
    <dt-resizable-panel id="content">
      Main content
    </dt-resizable-panel>
  </dt-resizable>
</dt-box>
```

### Three panels

```vue demo
<example-resizable-three-panel />
<!-- @code -->
<dt-box block-size="400" inline-size="100p">
  <dt-resizable>
    <dt-resizable-panel id="ex3-sidebar" initial-size="20p" user-min-size="300">
      Sidebar
    </dt-resizable-panel>
    <dt-resizable-handle />
    <dt-resizable-panel id="ex3-content">
      Content
    </dt-resizable-panel>
    <dt-resizable-handle />
    <dt-resizable-panel id="ex3-details" initial-size="25p" user-min-size="300">
      Details
    </dt-resizable-panel>
  </dt-resizable>
</dt-box>
```

### Vertical

```vue demo
<example-resizable-vertical />
<!-- @code -->
<dt-box block-size="400" inline-size="100p">
  <dt-resizable direction="column">
    <dt-resizable-panel id="exv-top" initial-size="40p">
      Top Panel
    </dt-resizable-panel>
    <dt-resizable-handle />
    <dt-resizable-panel id="exv-bottom">
      Bottom Panel
    </dt-resizable-panel>
  </dt-resizable>
</dt-box>
```

### Nested layouts

Resizable groups can be nested. For example, a horizontal sidebar + content layout where the content area is itself a vertical split:

```vue demo
<example-resizable-nested />
<!-- @code -->
<dt-box block-size="400" inline-size="100p">
  <dt-resizable>
    <dt-resizable-panel id="ex-sidebar" initial-size="25p" user-min-size="300" user-max-size="50p">
      Sidebar
    </dt-resizable-panel>
    <dt-resizable-handle />
    <dt-resizable-panel id="content">
      <dt-resizable direction="column">
        <dt-resizable-panel id="editor" initial-size="25p">
          Content Start
        </dt-resizable-panel>
        <dt-resizable-handle />
        <dt-resizable-panel id="terminal">
          Content End
        </dt-resizable-panel>
      </dt-resizable>
    </dt-resizable-panel>
  </dt-resizable>
</dt-box>
```

## Best practices

<dialtone-usage>
<template #do>

- Set `initial-size` on panels with a known width (sidebars, detail panes). Omit it on the main content panel so it fills the remaining space.
- Set `user-min-size` on every panel. Without it, panels can shrink to nearly zero. A minimum of `"300"` (192px) keeps most content usable.
- Use `storage-key` to persist layouts. Users expect their panel arrangement to survive a page refresh.
- Always provide a way to restore collapsed panels — for example, a menu icon button in a sibling panel's header.
</template>

<template #dont>

- Don't pass raw pixel values for sizes. Only percentage tokens (`"25p"`) and Dialtone layout tokens (`"500"`) are accepted.
- Don't set `initial-size` on every panel. Leave one panel without it so it absorbs remaining space and the layout always fills the container.
- Don't hide a panel without giving the user a way to bring it back. Provide an expand control in a visible sibling panel (e.g., a menu button in the content header).
</template>

</dialtone-usage>

## Constraints

All size props accept two formats: percentage tokens (e.g., `"25p"` for 25% of the container) and Dialtone layout tokens (e.g., `"500"` which resolves to 320px). Raw pixel values are not accepted — the component resolves token values from Dialtone's `--dt-layout-*` CSS custom properties at runtime, matching DtBox and the `d-w-*` / `d-h-*` utility classes.

On Dialtone 10 the size props are typed to also accept any string, so existing TypeScript code keeps compiling and editors still suggest the valid values. To check a value at build time, type it as `ResizableSize`: `"500"` and `"25p"` compile, `"320px"` does not. The next major version makes the props strict.

An invalid value never becomes a 0px size. In development the component logs an error naming the panel, the prop and the value, then ignores it: `initial-size` falls back to `"50p"`, a min, max or collapse size means no limit, and an invalid `system-min-size` or `system-max-size` falls back to the user limit. `"0"` is a valid size.

`initial-size` defines where a panel starts. For panels whose size should flex with the available space (like a main content area), omit `initial-size` and the panel will fill whatever space remains.

### User constraints

`user-min-size` and `user-max-size` set hard limits on how small or large a user can drag a panel. These are enforced during drag interactions.

```vue code-only
<dt-box block-size="400" inline-size="100p">
  <dt-resizable>
    <dt-resizable-panel
      id="sidebar"
      initial-size="30p"
      user-min-size="20p"
      user-max-size="50p"
    >
      Sidebar (min 20%, max 50%)
    </dt-resizable-panel>
  </dt-resizable>
</dt-box>
```

### System constraints

`system-min-size` and `system-max-size` define the range the layout engine uses when redistributing space during viewport resizes. These default to the user constraints when not specified. System min must be >= user min, and system max must be <= user max.

#### Fixed panels

Set `:resizable="false"` to fix a panel at its `initial-size`. Fixed panels cannot be dragged, and no handle is rendered between a fixed panel and its neighbor. The layout engine subtracts fixed panel widths first, then distributes the remaining space among resizable panels.

```vue code-only
<dt-box block-size="400" inline-size="100p">
  <dt-resizable>
    <dt-resizable-panel id="nav" initial-size="100" :resizable="false">
      Navigation (64px, fixed)
    </dt-resizable-panel>
    <dt-resizable-panel id="content">
      Content (fills remaining space)
    </dt-resizable-panel>
  </dt-resizable>
</dt-box>
```

## Resizing a panel from code

Call `resizePanel(id, pixels)` from a template ref or the default slot to set a panel's size. It works like dragging one of the panel's handles: the space comes from, or goes to, one neighbor. That is the next open panel, or the previous one when the next can't move. Collapsed and fixed panels are skipped, so a fixed panel between two panels keeps its size.

- The move stops where either panel reaches its min or max size, so the panel can end up smaller or larger than asked.
- Other panels keep their size. When no neighbor can move, nothing changes.
- A panel alone in the group keeps filling it.
- Both panels keep their new share as the container resizes, and `storage-key` saves their new sizes. It also saves the current size of every other open panel, so they keep the sizes they have; `panel-resize` fires only for the two panels that changed.

```vue code-only
<script setup>
import { ref } from 'vue';

const layout = ref(null);
// Content gives the side panel the extra space.
const widenSidePanel = () => layout.value.resizePanel('side', 400);
</script>

<template>
  <dt-button @click="widenSidePanel">Widen side panel</dt-button>
  <dt-resizable ref="layout">
    <dt-resizable-panel id="content">Content</dt-resizable-panel>
    <dt-resizable-handle />
    <dt-resizable-panel id="side" initial-size="25p" user-min-size="10p">Side panel</dt-resizable-panel>
  </dt-resizable>
</template>
```

## Collapsing panels

```vue demo-only
<example-resizable-collapsible />
```

Mark a panel as `collapsible` to let it collapse to zero width. Use the `collapsed` prop for the initial state, or call `collapsePanel()` from a template ref.

```vue code-only
<dt-box block-size="400" inline-size="100p">
  <dt-resizable @panel-collapse="onPanelCollapse">
    <dt-resizable-panel
      id="sidebar"
      initial-size="25p"
      user-min-size="300"
      collapsible
      :collapsed="isSidebarCollapsed"
    >
      Sidebar
    </dt-resizable-panel>
    <dt-resizable-handle />
    <dt-resizable-panel id="content">
      <header>
        <button @click="isSidebarCollapsed = !isSidebarCollapsed">
          Toggle sidebar
        </button>
      </header>
      Content
    </dt-resizable-panel>
  </dt-resizable>
</dt-box>
```

```js
<script setup>
import { ref } from 'vue';

const isSidebarCollapsed = ref(false);

function onPanelCollapse (panelId, collapsed) {
  if (panelId === 'sidebar') {
    isSidebarCollapsed.value = collapsed;
  }
}
</script>

```

Listen to `@panel-collapse` to keep your local state in sync — the panel can also be collapsed by the system (auto-collapse rules, viewport resize). Always provide a visible control in a sibling panel to restore a collapsed panel.

### Expanding at a size

Pass `size` (in pixels) to `collapsePanel()` to open a panel at a specific width instead of the size it had before it collapsed:

```js
resizableRef.value.collapsePanel('sidebar', false, { size: 320 });
```

The size is clamped to the panel's min and max limits, the same way `resizePanel()` clamps, and the other panels share the rest of the room. Without `size`, the panel returns to the size it had before it collapsed (or to its `initial-size` if it started collapsed). `size` is ignored when you collapse a panel. Collapse and expand, including expand at a size, report through `panel-collapse`, not `panel-resize`.

While the container is hidden (it measures 0 px), `collapsePanel()` and `resizePanel()` calls are queued and applied in call order once it is measured, so the layout matches a visible container: `panel-collapse` fires when you call, and `panel-resize` fires after the measurement with the final sizes.

`resizePanel()` does nothing on a collapsed panel. In development it logs a warning (once per panel, and not for a size of 0) pointing you to `collapsePanel(id, false, { size })`.

### Dynamic constraints on collapse

For layouts where a panel starts hidden (e.g., a detail pane that opens when an item is selected), bind `initial-size` to a computed value that changes based on collapsed state:

```vue code-only
<dt-box block-size="400" inline-size="100p">
  <dt-resizable>
    <dt-resizable-panel
      id="list"
      :initial-size="isDetailOpen ? '30p' : '100p'"
    >
      List
    </dt-resizable-panel>
    <dt-resizable-handle />
    <dt-resizable-panel
      id="detail"
      :initial-size="isDetailOpen ? '70p' : '0p'"
      collapsible
      :collapsed="!isDetailOpen"
    >
      Detail
    </dt-resizable-panel>
  </dt-resizable>
</dt-box>
```

### Auto-collapse rules

Use `collapse-rules` to define which panels collapse first when space gets tight. Lower priority numbers collapse first.

```vue code-only
<dt-box block-size="400" inline-size="100p">
  <dt-resizable
    :collapse-rules="[
      { panelId: 'details', priority: 1 },
      { panelId: 'sidebar', priority: 2 },
    ]"
  >
    ...
  </dt-resizable>
</dt-box>
```

## Persisting panel sizes

Add a `storage-key` to save panel sizes to localStorage automatically. Users resize once, and the layout restores on their next visit.

```vue code-only
<dt-box block-size="400" inline-size="100p">
  <dt-resizable storage-key="my-layout">
    ...
  </dt-resizable>
</dt-box>
```

For state management integration (Pinia, Vuex, or an API), implement the `ResizableStorageAdapter` interface and pass it via `:storage`:

```js
const piniaAdapter = {
  save(data) { layoutStore.setLayout(data); },
  load() { return layoutStore.layout; },
  clear() { layoutStore.clearLayout(); },
};
```

```vue code-only
<dt-box block-size="400" inline-size="100p">
  <dt-resizable :storage="piniaAdapter">
    ...
  </dt-resizable>
</dt-box>
```

When both `storage-key` and `:storage` are provided, the custom adapter takes precedence.

## Space allocation

Whenever a panel opens, closes or the container resizes, the layout engine hands out space in this order:

- **Fixed panels** (`resizable="false"`) keep their size.
- **Panels the user has resized** (by dragging, with the keyboard, or with `resizePanel()`) keep their share of the group, so they scale with the container, except while a late panel is open (below).
- **Untouched panels** split what is left, in proportion to their current sizes (initial sizes on first layout), within their min and max limits. A panel held at a limit is set aside, and the space it gives up or takes goes to the other untouched panels in equal parts, not in proportion. When every untouched panel is held at a limit (a min or a max) and space is left, the last one takes the rest and can exceed its max.
- **On a late open**, a panel that mounts after the first layout (for example with `v-if`), when the user has resized every other resizable panel, opens at its `initial-size`, or at its saved size if a resize saved one before it closed. The resized panels make room in proportion to their space above their minimums, and never go below a minimum or the size where a collapse rule would collapse them, so the new panel can open smaller. Panels that mount in the same tick make room together, and a panel that mounts while the container is hidden makes room once it is measured. If some other panel was never resized, the new panel shares the space with it instead.
- **While a late panel is open**, a drag or keyboard step between two panels that made room for it is applied to the sizes the user set. The panels stay where the user put them, and the change is still there after the late panel closes. When the sizes the user set can't give the same layout, for example because a maximum is in the way, the sizes on screen are saved instead. Calling `resizePanel()`, resizing the late panel itself, or collapsing or expanding another panel also saves the sizes on screen. When a panel that made room unmounts, the room is worked out again from the sizes the user set.
- **On a late close**, when that panel unmounts or collapses, the sizes the user set come back. Opening and closing it saves nothing. If the sizes on screen were saved while it was open, the group fills as below instead. A saved layout that loads with a shown panel it has no room for (the panel had closed before the save) opens that panel the way a late open does.
- **On any other close**, when every open panel holds a share, the freed space goes to the open panels from the last one backwards, each up to its max.
- **On collapse**, the shares of hand-resized panels are cleared so the remaining open panels fill the room the collapsed panel gave up.
- **On expand**, the sizes from before the collapse come back, unless the panel was collapsed automatically and the container has changed by more than 10% since. A panel that was collapsed opens at its last share if it had one, otherwise at its `initial-size`. The sizes from before a collapse are kept in memory only, so after a reload expanding a panel that was saved collapsed does not bring back the other panels' earlier sizes.

> The `space-allocation-strategy` prop (`proportional`, `preserve-manual`) has been deprecated. It has never changed the layout; it is still accepted, logs a warning in development, and will be removed in the next major version. Remove it from your templates.

### Offset from fixed elements

```vue demo-only
<example-resizable-offset />
```

When a fixed or absolutely positioned element (like a toolbar or header) overlaps the resizable area, set `offset-element` on `DtResizable` to automatically offset all handles and panel content below it.

```vue code-only
<dt-box block-size="400" inline-size="100p">
  <dt-resizable offset-element="#doc-demo-toolbar">
    <dt-box
      id="doc-demo-toolbar"
      padding-inline="200"
      surface="secondary-opaque"
      border-width-block-end="100"
      block-size="75"
      class="d-ps-absolute d-t-0 d-l-0 d-r-0 d-zi-base1 d-d-flex d-ai-center d-jc-center
      "
    >
      Fixed Toolbar (48px)
    </dt-box>
    <dt-resizable-panel id="exo-left" initial-size="50p" class="d-bgc-positive">
      Left Panel
    </dt-resizable-panel>
    <dt-resizable-handle />
    <dt-resizable-panel id="exo-right" initial-size="50p" class="d-bgc-warning-subtle">
      Right Panel
    </dt-resizable-panel>
  </dt-resizable>
</dt-box>
```

Alternatively, use `offset-amount` for an explicit pixel value without measuring an element. If both are provided, `offset-amount` takes precedence.

## Events

Listen to size changes with `@panel-resize` and `@resize-end`:

```vue code-only
<dt-resizable
  @panel-resize="(panelId, px, source) => saveSize(panelId, px)"
  @resize-end="(handleId, sizes) => saveLayout(sizes)"
>
  ...
</dt-resizable>
```

| Event | Payload | Fires |
| --- | --- | --- |
| `panel-resize` | `(panelId, px, source)` | Once per panel for every committed size change. `source` is `'drag'`, `'keyboard'`, `'api'` (a `resizePanel()` call) or `'reset'`. |
| `resize-end` | `(handleId, sizes)` | After every user gesture on a handle that changed sizes: the end of a drag, each key step (arrows, Home, End), and a handle reset. `sizes` maps every panel id to its size in px after the change, including any auto-collapse it caused. A drag with no movement or a cancelled drag emits only `resize-start`. |
| `resize-start` | `(handleId)` | When a drag begins. |
| `panel-collapse` | `(panelId, collapsed)` | When a panel collapses or expands. |

Collapse and expand report through `panel-collapse`, not `panel-resize`. A reset of all panels (`resetPanels()` with its default, or a handle with `reset-behavior="all"`) clears saved state, so a collapsed panel opens again without a `panel-collapse` event; its new size arrives through `panel-resize` with source `reset`. Listeners that only take the first argument keep working. `resize-end` also fires for key steps and handle resets, not only for drags, so debounce it if you write to a server.

## Accessibility

### Keyboard navigation

Each resize handle has `role="separator"` with `aria-orientation`, `aria-valuenow`, `aria-valuemin`, `aria-valuemax`, `aria-controls`, and `aria-valuetext` reflecting the current layout. Handles are always focusable (`tabindex="0"`) and follow the [W3C ARIA separator pattern](https://www.w3.org/WAI/ARIA/apg/patterns/windowsplitter/).

| Key | Action |
| --- | --- |
| Arrow keys | Resize by 8px |
| Shift + Arrow | Resize by 24px |
| Ctrl/Cmd + Arrow | Resize by 1px |
| Enter | Collapse or expand the adjacent panel (if collapsible) |
| Home | Set panel to minimum size |
| End | Set panel to maximum size |
| R | Reset adjacent panels to initial sizes |
| Escape | Remove focus from the handle |

Size changes are announced to screen readers via an `aria-live` region. All announcement strings are configurable via the `messages` prop on `DtResizable` for i18n.

Double-clicking a handle resets the two adjacent panels to their initial size proportions.

## Vue API

### DtResizable

<component-vue-api component-name="resizable" />

### DtResizablePanel

<component-vue-api component-name="resizable_panel" />

### DtResizableHandle

<component-vue-api component-name="resizable_handle" />

<script setup>
import ExampleResizable from '@exampleComponents/ExampleResizable.vue';
import ExampleResizableNested from '@exampleComponents/ExampleResizableNested.vue';
import ExampleResizableThreePanel from '@exampleComponents/ExampleResizableThreePanel.vue';
import ExampleResizableVertical from '@exampleComponents/ExampleResizableVertical.vue';
import ExampleResizableCollapsible from '@exampleComponents/ExampleResizableCollapsible.vue';
import ExampleResizableOffset from '@exampleComponents/ExampleResizableOffset.vue';
</script>
