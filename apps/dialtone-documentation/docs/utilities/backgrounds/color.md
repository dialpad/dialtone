---
title: Background color
description: Utilities for setting the background color.
keywords: ["bg color","background colour","bgc"]
---

> [!WARNING]
> Before using background color utilities, first consider [semantic surface colors](/design/colors/palette/#surface).

## Usage

Use `d-bgc-{color}` to set an element's background color.

```vue demo
<!-- @wrapper -->
<dt-stack gap="200" :direction="{ 'default': 'column', 'md': 'row' }">
  <div class="d-p-200 d-bar-300 d-bgc-primary">Primary</div>
  <div class="d-p-200 d-bar-300 d-bgc-critical">Critical</div>
</dt-stack>
```

## Hover

Use `h:d-bgc-{color}` to change an element's `:hover` state background color.

```vue demo
<dt-button kind="unstyled" class="d-p-200 d-bgc-primary h:d-bgc-critical">
  Hover over me
</dt-button>
```

## Focus

Use `f:d-bgc-{color}` to change an element's `:focus` and `:focus-within` state background color.

```vue demo
<dt-button kind="unstyled" class="d-p-200 d-bgc-primary f:d-bgc-critical">
  Focus me
</dt-button>
```

## Focus visible

Use `fv:d-bgc-{color}` to change an element's `:focus-visible` state background color [only when focused by keyboard].

```vue demo
<dt-button kind="unstyled" class="d-p-200 d-bgc-primary fv:d-bgc-critical">
  Keyboard focus me
</dt-button>
```

## Changing opacity

Use `d-bgo{stop}` to change an element's background color opacity. You can also change the background color opacity on `:hover`, `:focus`, `:focus-visible` by using the respective `h:d-bgo{stop}`, `f:d-bgo{stop}`, `fv:d-bgo{stop}` prefixes.

```vue demo
<!-- @wrapper -->
<dt-stack gap="200" :direction="{ 'default': 'column', 'md': 'row' }">
  <div class="d-p-100 d-bgc-critical d-bar-300 d-bgo100">100%</div>
  <div class="d-p-100 d-bgc-critical d-bar-300 d-bgo99">99%</div>
  <div class="d-p-100 d-bgc-critical d-bar-300 d-bgo95">95%</div>
  <div class="d-p-100 d-bgc-critical d-bar-300 d-bgo90">90%</div>
  <div class="d-p-100 d-bgc-critical d-bar-300 d-bgo75">75%</div>
  <div class="d-p-100 d-bgc-critical d-bar-300 d-bgo50">50%</div>
  <div class="d-p-100 d-bgc-critical d-bar-300 d-bgo25">25%</div>
  <div class="d-p-100 d-bgc-critical d-bar-300 d-bgo10">10%</div>
  <div class="d-p-100 d-bgc-critical d-bar-300 d-bgo0">0%</div>
</dt-stack>
```

## Inverted

> [!INFO] Tip
> Avoid `-inverted` utility variants. Use the [v-dt-mode directive](/components/mode-island.html#inverting) with base classes instead -- it automatically resolves the correct colors for the current mode.

```vue demo
<!-- @wrapper -->
<dt-stack gap="200" :direction="{ 'default': 'column', 'md': 'row' }">
  <div v-dt-mode:invert class="d-p-200 d-bar-300 d-bgc-primary">Primary</div>
  <div v-dt-mode:invert class="d-p-200 d-bar-300 d-bgc-critical">Critical</div>
</dt-stack>
```

## Shell colors

Shell colors are for the frame around an app: the top bar, the side rail and the sidebar. For anything inside a page, use the other colors on this page.

```vue demo
<!-- @wrapper -->
<dt-stack direction="row" gap="200" class="d-p-200 d-bgc-shell-default d-bar-300" wrap>
  <dt-button kind="unstyled" class="d-p-200 d-bar-300 d-fc-shell-primary d-bgc-shell-action-muted-default h:d-bgc-shell-action-muted-hover">
    Hover over me
  </dt-button>
</dt-stack>
```

## Classes

<new-utility-class-table :classes="backgroundColors">
  <template #example="{ className }">
    <div
      class="d-fl-shrink0 d-size-75 d-bar-circle d-ba d-bc-moderate"
      :class="className"
    />
  </template>
</new-utility-class-table>

<script setup>
  import { inject } from 'vue';
  import { extractUtilityClasses } from '@utilities';

  /*Excluded classes that have incorrect naming, should be renamed to `d-bgclip` to avoid conflicts*/
  const excludedClasses = ['d-bgc-border-box', 'd-bgc-content-box', 'd-bgc-padding-box', 'd-bgc-text'];

  const utilityClassDocs = inject('utilityClassDocs');
  const backgroundColors = extractUtilityClasses(utilityClassDocs, 'd-bgc-');
</script>
