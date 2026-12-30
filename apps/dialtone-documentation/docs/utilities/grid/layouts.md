---
title: Layouts
description: Common grid layout patterns used throughout Dialpad and UberConference.
keywords: ["css grid","grid layout","grid template","columns","rows","auto-fit","auto-fill","card grid"]
---

## Sidebar

Use `.d-gl-sidebar` to create a simple 2-column layout with a sidebar and main content area.

### CSS variables

| CSS Var | Output |
| --- | --- |
| `var(--sidebar-width)` | `minmax(20rem, 30rem);` |
| `var(--content-width)` | `minmax(32rem, 90ch);` |

### Example

```vue demo
<dt-stack as="header" align="center" justify="center" class="d-p-200 d-w100p d-hmn-350">
  <div class="d-d-grid d-gl-sidebar d-g-200 d-w100p d-bar-400 d-of-auto d-bgc-moderate d-hmn-350" style="--sidebar-width: minmax(10rem, 20rem);">
    <dt-stack direction="row" align="center" justify="center" class="d-ga-sidebar d-p-200 d-bgc-moderate-opaque d-bar-300">Sidebar</dt-stack>
    <dt-stack direction="row" align="center" justify="center" class="d-ga-content d-p-200 d-bgc-moderate-opaque d-bar-300">Content</dt-stack>
  </div>
</dt-stack>
```

## Header

Use `.d-gl-header` to create a simple 2-row layout with a header area and main content area. Usually this is nested within a `.d-gl-sidebar` content area.

### CSS variables

| CSS Var | Output |
| --- | --- |
| `var(--header-height)` | `minmax(6.4rem, min-content);` |
| `var(--content-height)` | `minmax(64rem, max-content);` |

### Example

```vue demo
<dt-stack as="header" align="center" justify="center" class="d-p-200 d-w100p d-of-auto d-hmn-350">
  <div class="d-d-grid d-gl-sidebar d-g-200 d-w100p d-bar-400 d-bgc-moderate d-hmn-350" style="--sidebar-width: minmax(10rem, 20rem);">
    <dt-stack direction="row" align="center" justify="center" class="d-ga-sidebar d-p-200 d-bgc-moderate-opaque d-bar-300">Sidebar</dt-stack>
    <div class="d-ga-content d-d-grid d-gl-header d-g-200 d-p-200 d-bgc-moderate-opaque d-bar-300" style="--content-height: minmax(24rem, max-content);">
      <dt-stack direction="row" align="center" justify="center" class="d-ga-header d-p-200 d-bgc-moderate-opaque d-bar-300">Header</dt-stack>
      <dt-stack direction="row" align="center" justify="center" class="d-ga-content d-p-200 d-bgc-moderate-opaque d-bar-300">Content</dt-stack>
    </div>
  </div>
</dt-stack>
```

## Columns

Use `.d-g-cols{n}` to create a multi-column layout.

### Classes

<utility-class-table>
  <template #content>
    <tbody>
      <tr v-for="i in [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]">
        <th scope="row" class="d-code--sm d-docsite-code">.d-g-cols{{ i }}</th>
        <td class="d-code--sm">grid-template-columns: repeat({{ i }},  minmax(0, 1fr)) !important;</td>
      </tr>
    </tbody>
  </template>
</utility-class-table>

### Example

```vue demo
<dt-stack as="header" align="center" justify="center" class="d-w100p d-hmn-350">
  <div class="d-d-grid d-g-cols4 d-g-200 d-w100p d-bar-400 d-bgc-moderate d-hmn-350">
    <dt-stack direction="row" align="center" justify="center" class="d-p-200 d-bgc-moderate-opaque d-bar-300">1</dt-stack>
    <dt-stack direction="row" align="center" justify="center" class="d-p-200 d-bgc-moderate-opaque d-bar-300">2</dt-stack>
    <dt-stack direction="row" align="center" justify="center" class="d-p-200 d-bgc-moderate-opaque d-bar-300">3</dt-stack>
    <dt-stack direction="row" align="center" justify="center" class="d-p-200 d-bgc-moderate-opaque d-bar-300">4</dt-stack>
    <dt-stack direction="row" align="center" justify="center" class="d-p-200 d-bgc-moderate-opaque d-bar-300">5</dt-stack>
    <dt-stack direction="row" align="center" justify="center" class="d-p-200 d-bgc-moderate-opaque d-bar-300">6</dt-stack>
    <dt-stack direction="row" align="center" justify="center" class="d-p-200 d-bgc-moderate-opaque d-bar-300">7</dt-stack>
    <dt-stack direction="row" align="center" justify="center" class="d-p-200 d-bgc-moderate-opaque d-bar-300">8</dt-stack>
  </div>
</dt-stack>
<!-- @code -->
<div class="d-d-grid d-g-200 d-g-cols4">
  <div>1</div>
  <div>2</div>
  <div>3</div>
  <div>4</div>
  <div>5</div>
  <div>6</div>
  <div>7</div>
  <div>8</div>
</div>
```

## Auto-fit and auto-fill columns

Use `.d-g-cols-fit-{stop}` or `.d-g-cols-fill-{stop}` to lay out as many columns as fit, each at least as wide as the `--dt-layout-{stop}` token, so items wrap without breakpoints. The number is a layout token stop, not a spacing stop: `200` is 128px here, while `d-g-200` is a 16px gap. Use `fit` when a few items should stretch to fill the row, and `fill` when each item should keep the same size as it would in a full row. In a container narrower than the stop, you get one column that shrinks to the container.

### Classes

<script setup>
  import { layout } from '@data/width-height.json';

  const columnStops = layout.filter(({ stop }) => Number(stop) >= 100 && Number(stop) <= 800);
</script>

<utility-class-table data-table="auto-columns">
  <template #content>
    <tbody v-for="mode in ['fit', 'fill']">
      <tr v-for="{ stop, px } in columnStops">
        <th scope="row" class="d-code--sm d-docsite-code">.d-g-cols-{{ mode }}-{{ stop }}</th>
        <td class="d-code--sm">grid-template-columns: repeat(auto-{{ mode }}, minmax(min(100%, var(--dt-layout-{{ stop }})), 1fr)) !important; <span class="d-fc-tertiary">/* {{ px }}px */</span></td>
      </tr>
    </tbody>
  </template>
</utility-class-table>

### Fit

The three items stretch to share the whole row.

```vue demo
<dt-stack as="header" align="center" justify="center" class="d-w100p d-hmn-350">
  <div class="d-d-grid d-g-cols-fit-200 d-g-200 d-w100p d-bar-400 d-bgc-moderate">
    <dt-stack direction="row" align="center" justify="center" class="d-p-200 d-bgc-moderate-opaque d-bar-300">1</dt-stack>
    <dt-stack direction="row" align="center" justify="center" class="d-p-200 d-bgc-moderate-opaque d-bar-300">2</dt-stack>
    <dt-stack direction="row" align="center" justify="center" class="d-p-200 d-bgc-moderate-opaque d-bar-300">3</dt-stack>
  </div>
</dt-stack>
<!-- @code -->
<div class="d-d-grid d-g-200 d-g-cols-fit-200">
  <div>1</div>
  <div>2</div>
  <div>3</div>
</div>
```

### Fill

The three items keep their column width and the rest of the row stays empty.

```vue demo
<dt-stack as="header" align="center" justify="center" class="d-w100p d-hmn-350">
  <div class="d-d-grid d-g-cols-fill-200 d-g-200 d-w100p d-bar-400 d-bgc-moderate">
    <dt-stack direction="row" align="center" justify="center" class="d-p-200 d-bgc-moderate-opaque d-bar-300">1</dt-stack>
    <dt-stack direction="row" align="center" justify="center" class="d-p-200 d-bgc-moderate-opaque d-bar-300">2</dt-stack>
    <dt-stack direction="row" align="center" justify="center" class="d-p-200 d-bgc-moderate-opaque d-bar-300">3</dt-stack>
  </div>
</dt-stack>
<!-- @code -->
<div class="d-d-grid d-g-200 d-g-cols-fill-200">
  <div>1</div>
  <div>2</div>
  <div>3</div>
</div>
```

## Nesting grids

Unlike some CSS, CSS grid does not cascade beyond the parent and its direct children (`parent-element > *`). We can use this to our advantage by being able to nest grids within each other without cascade errors.

```vue demo
<div class="d-d-grid d-g-cols2 d-g-200 d-w100p d-bar-400 d-bgc-moderate d-hmn-350">
  <dt-stack direction="row" align="center" justify="center" class="d-p-200 d-bgc-moderate-opaque d-bar-300">1</dt-stack>
  <div class="d-d-grid d-g-cols2 d-g-200 d-p-200 d-bgc-moderate-opaque d-bar-300">
    <dt-stack direction="row" align="center" justify="center" class="d-p-200 d-bgc-moderate-opaque d-bar-300">3</dt-stack>
    <dt-stack direction="row" align="center" justify="center" class="d-p-200 d-bgc-moderate-opaque d-bar-300">4</dt-stack>
  </div>
</div>
```
