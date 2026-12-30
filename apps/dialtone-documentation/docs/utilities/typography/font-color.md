---
title: Font color
description: Utilities to change an element's font-color.
keywords: ["text color", "foreground color", "font colour"]
---

> [!WARNING] Use DtText over CSS utilities
> Reach for the [DtText](/components/text) component before considering any typography utility.

## Use DtText's `tone` prop

Use [DtText's](/components/text.html#tone) `tone` prop to declare the text's tone, which will map to a foreground color. By default, the tone is inherited from its parent.

```vue demo
<!-- @wrapper -->
<dt-stack class="d-py-100 d-px-200 d-bgc-primary d-bar-300">
  <dt-text tone="primary">primary</dt-text>
  <dt-text tone="secondary">secondary</dt-text>
  <dt-text tone="tertiary">tertiary</dt-text>
  <dt-text tone="muted">muted</dt-text>
  <dt-text tone="disabled">disabled</dt-text>
  <dt-text tone="placeholder">placeholder</dt-text>
  <dt-text tone="positive">positive</dt-text>
  <dt-text tone="positive-strong">positive-strong</dt-text>
  <dt-text tone="warning">warning</dt-text>
  <dt-text tone="critical">critical</dt-text>
  <dt-text tone="critical-strong">critical-strong</dt-text>
</dt-stack>
```

<code-example-tabs
vueCode='
<dt-text tone="{{tone}}">...</dt-text>
'/>

## Usage

Use `d-fc-{color}` to change an element's text color.

```vue demo
<p class="d-fc-critical">The quick brown fox jumps over the lazy dog.</p>
```

## Hover

Use `h:d-fc-{color}` to change an element's text color `:hover` state.

```vue demo
<dt-button kind="unstyled" class="d-fc-critical h:d-fc-positive">Hover over me</dt-button>
```

## Focus

Use `f:d-fc-{color}` to change an element's text color `:focus` and `:focus-within` state.

```vue demo
<dt-button kind="unstyled" class="d-fc-critical f:d-fc-positive">Focus me</dt-button>
```

## Focus visible

Use `fv:d-fc-{color}` to change an element's text color on `:focus-visible` state [only when focused by keyboard].

```vue demo
<dt-button kind="unstyled" class="d-fc-critical fv:d-fc-positive">Keyboard focus me</dt-button>
```

## Inverted

> [!INFO] Tip
> Avoid `-inverted` utility variants, which will be sunset. Use the [v-dt-mode directive](/components/mode-island.html#inverting) with base classes instead -- it automatically resolves the correct colors for the current mode.

```vue demo
<dt-stack direction="row" gap="400">
  <dt-stack class="d-py-100 d-px-200 d-bgc-primary d-bar-300">
    <dt-text tone="primary">primary</dt-text>
    <dt-text tone="secondary">secondary</dt-text>
    <dt-text tone="tertiary">tertiary</dt-text>
    <dt-text tone="muted">muted</dt-text>
    <dt-text tone="disabled">disabled</dt-text>
    <dt-text tone="placeholder">placeholder</dt-text>
    <dt-text tone="positive">positive</dt-text>
    <dt-text tone="positive-strong">positive-strong</dt-text>
    <dt-text tone="warning">warning</dt-text>
    <dt-text tone="critical">critical</dt-text>
    <dt-text tone="critical-strong">critical-strong</dt-text>
  </dt-stack>
  <dt-stack class="d-py-100 d-px-200 d-bgc-contrast d-bar-300">
    <dt-text v-dt-mode:invert tone="primary">primary</dt-text>
    <dt-text v-dt-mode:invert tone="secondary">secondary</dt-text>
    <dt-text v-dt-mode:invert tone="tertiary">tertiary</dt-text>
    <dt-text v-dt-mode:invert tone="muted">muted</dt-text>
    <dt-text v-dt-mode:invert tone="disabled">disabled</dt-text>
    <dt-text v-dt-mode:invert tone="placeholder">placeholder</dt-text>
    <dt-text v-dt-mode:invert tone="positive">positive</dt-text>
    <dt-text v-dt-mode:invert tone="positive-strong">positive-strong</dt-text>
    <dt-text v-dt-mode:invert tone="warning">warning</dt-text>
    <dt-text v-dt-mode:invert tone="critical">critical</dt-text>
    <dt-text v-dt-mode:invert tone="critical-strong">critical-strong</dt-text>
  </dt-stack>
</dt-stack>
```

<code-example-tabs
vueCode='
<dt-stack gap="300" class="d-py-100 d-px-200 d-bgc-contrast d-bar-300">
  <dt-text v-dt-mode:invert tone="primary">primary</dt-text>
  <dt-text v-dt-mode:invert tone="secondary">secondary</dt-text>
  <dt-text v-dt-mode:invert tone="tertiary">tertiary</dt-text>
  <dt-text v-dt-mode:invert tone="muted">muted</dt-text>
  <dt-text v-dt-mode:invert tone="disabled">disabled</dt-text>
  <dt-text v-dt-mode:invert tone="placeholder">placeholder</dt-text>
  <dt-text v-dt-mode:invert tone="positive">positive</dt-text>
  <dt-text v-dt-mode:invert tone="positive-strong">positive-strong</dt-text>
  <dt-text v-dt-mode:invert tone="warning">warning</dt-text>
  <dt-text v-dt-mode:invert tone="critical">critical</dt-text>
  <dt-text v-dt-mode:invert tone="critical-strong">critical-strong</dt-text>
</dt-stack>
'/>

## Changing opacity

Use `d-fco{n}` to change an element's text color opacity. You can also change font color opacity on `:hover`, `:focus`,
`:focus-visible` by using the respective `h:d-fco{n}`, `f:d-fco{n}`, `fv:d-fco{n}` prefixes.

```vue demo
<p class="d-fc-critical">The quick brown fox jumps over the lazy dog.</p>
<p class="d-fc-critical d-fco99">The quick brown fox jumps over the lazy dog.</p>
<p class="d-fc-critical d-fco95">The quick brown fox jumps over the lazy dog.</p>
<p class="d-fc-critical d-fco90">The quick brown fox jumps over the lazy dog.</p>
<p class="d-fc-critical d-fco75">The quick brown fox jumps over the lazy dog.</p>
<p class="d-fc-critical d-fco50">The quick brown fox jumps over the lazy dog.</p>
<p class="d-fc-critical d-fco25">The quick brown fox jumps over the lazy dog.</p>
<p class="d-fc-critical d-fco10">The quick brown fox jumps over the lazy dog.</p>
<p class="d-fc-critical d-fco0">The quick brown fox jumps over the lazy dog.</p>
```

## Shell colors

Shell colors are for the frame around an app: the top bar, the side rail and the sidebar. For anything inside a page, use the other colors on this page.

```vue demo
<dt-box class="d-bgc-shell-default" padding="200" border-radius="300">
  <dt-stack direction="row" align="center" gap="200" wrap>
    <span class="d-fc-shell-primary">Shell primary</span>
    <dt-button kind="unstyled" class="d-p-100 d-bar-300 d-fc-shell-action-muted-default h:d-fc-shell-action-primary-strong">
      Hover over me
    </dt-button>
  </dt-stack>
</dt-box>
```

## Classes

<new-utility-class-table :classes="fontColors">
  <template #example="{ className }">
    <dt-stack direction="row" align="center" justify="center" class="d-fl-shrink0 d-size-75 d-bar-circle d-ba d-bc-moderate" :class="[
        {'d-bgc-primary': !className.endsWith('inverted') && !className.includes('-shell-')},
        {'d-bgc-shell-default': className.includes('-shell-') && !className.includes('-mention-')},
        {'d-bgc-shell-mention-primary': className.includes('-shell-mention-')},
        {'d-bgc-contrast': className.endsWith('inverted')},
        className
      ]">
      <span>Aa</span>
    </dt-stack>
  </template>
</new-utility-class-table>

<script setup>
  import { inject } from 'vue';
  import { extractUtilityClasses } from '@utilities';

  const utilityClassDocs = inject('utilityClassDocs');
  const fontColors = extractUtilityClasses(utilityClassDocs, 'd-fc-');
</script>
