---
title: Flex basis
description: Utilities for setting the size a flex item starts from before it grows or shrinks.
keywords: ["flexbox", "flex basis", "starting width", "wrap when it does not fit"]
---

Say you have a search field, a filter and a sort menu. You want them on one row until there's no longer room for them.

`flex-basis` gives each of them a width to start from. Here `d-fl-basis-250` starts every item at 160px, with 8px between them, and `wrap` on the DtStack lets them move to a new line.

```vue demo
<!-- @wrapper -->
<dt-box inline-size="100p">
  <dt-stack gap="200">
    <dt-box inline-size="800" max-inline-size="100p" border-width="100" border-radius="300">
      <dt-stack direction="row" gap="100" wrap>
        <dt-box class="d-fl-basis-250 d-fl-grow1" padding="100" surface="moderate" border-radius="300">Search</dt-box>
        <dt-box class="d-fl-basis-250 d-fl-grow1" padding="100" surface="moderate" border-radius="300">Filter</dt-box>
        <dt-box class="d-fl-basis-250 d-fl-grow1" padding="100" surface="moderate" border-radius="300">Sort</dt-box>
      </dt-stack>
    </dt-box>
    <dt-box inline-size="550" max-inline-size="100p" border-width="100" border-radius="300">
      <dt-stack direction="row" gap="100" wrap>
        <dt-box class="d-fl-basis-250 d-fl-grow1" padding="100" surface="moderate" border-radius="300">Search</dt-box>
        <dt-box class="d-fl-basis-250 d-fl-grow1" padding="100" surface="moderate" border-radius="300">Filter</dt-box>
        <dt-box class="d-fl-basis-250 d-fl-grow1" padding="100" surface="moderate" border-radius="300">Sort</dt-box>
      </dt-stack>
    </dt-box>
  </dt-stack>
</dt-box>
```

Two items need 328px to sit side by side. The second row is at most 352px wide: two fit, the third wraps, and `d-fl-grow1` lets it fill the new line. Below 328px, each item gets its own line.

`min-inline-size` can force a wrap too, but it also stops an item from ever getting narrower than that. A basis only says where to start.

> [!INFO] DtStack lays out the row
> Keep using [DtStack](/components/stack.html) for direction, gap and wrapping. A basis goes on each child, which DtStack has no prop for.

## A starting width

The size you set is where an item begins. It can end up wider when it grows, or narrower when the row is tight. Setting a basis doesn't make an item grow; add `d-fl-grow1` for that.

The first row below has a basis only. The second adds `d-fl-grow1`, and the leftover space is split between the two items.

```vue demo
<!-- @wrapper -->
<dt-box inline-size="100p">
  <dt-stack gap="200">
    <dt-stack direction="row" gap="100">
      <dt-box class="d-fl-basis-200" padding="100" surface="moderate" border-radius="300">Basis 128px</dt-box>
      <dt-box class="d-fl-basis-200" padding="100" surface="moderate" border-radius="300">Basis 128px</dt-box>
    </dt-stack>
    <dt-stack direction="row" gap="100">
      <dt-box class="d-fl-basis-200 d-fl-grow1" padding="100" surface="moderate" border-radius="300">Basis and grow</dt-box>
      <dt-box class="d-fl-basis-200 d-fl-grow1" padding="100" surface="moderate" border-radius="300">Basis and grow</dt-box>
    </dt-stack>
  </dt-stack>
</dt-box>
```

## `auto` and `0`

`d-fl-basis-auto` starts an item from its own width, or from its content when it has no width. `d-fl-basis-0` starts every item from nothing, and the width of its text stops counting toward its share.

With both rows set to grow, the `auto` row gives the longer label more room. The `0` row splits it evenly. That holds as long as each item's content and `min-` and `max-` sizes fit inside its share.

```vue demo
<!-- @wrapper -->
<dt-box inline-size="100p">
  <dt-stack gap="200">
    <dt-stack direction="row" gap="100">
      <dt-box class="d-fl-basis-auto d-fl-grow1" padding="100" surface="moderate" border-radius="300">Auto</dt-box>
      <dt-box class="d-fl-basis-auto d-fl-grow1" padding="100" surface="moderate" border-radius="300">Auto, with a longer label</dt-box>
    </dt-stack>
    <dt-stack direction="row" gap="100">
      <dt-box class="d-fl-basis-0 d-fl-grow1" padding="100" surface="moderate" border-radius="300">Zero</dt-box>
      <dt-box class="d-fl-basis-0 d-fl-grow1" padding="100" surface="moderate" border-radius="300">Zero, with a longer label</dt-box>
    </dt-stack>
  </dt-stack>
</dt-box>
```

`auto` is mostly useful for undoing a basis at a breakpoint, as in `d-fl-basis-0 md:d-fl-basis-auto`.

## Basis and width

In a row, any basis other than `auto` replaces the width as the starting size. Both boxes below have `inline-size="100"` (64px). The first starts at 160px anyway. The second has `d-fl-basis-auto`, which keeps the 64px width.

```vue demo
<!-- @wrapper -->
<dt-box inline-size="100p">
  <dt-stack direction="row" gap="100">
    <dt-box class="d-fl-basis-250" inline-size="100" padding="100" surface="moderate" border-radius="300">160px</dt-box>
    <dt-box class="d-fl-basis-auto" inline-size="100" padding="100" surface="moderate" border-radius="300">64px</dt-box>
  </dt-stack>
</dt-box>
```

The `min-` and `max-` sizes still apply on top of the basis.

## When an item won't get smaller

A flex item won't shrink below its content by default, whatever its basis says. A long URL or an unbroken file name can push the whole row wider than its container.

In the first row below, the file name pushes Share out of view. In the second, it truncates.

Set `min-inline-size="0"` on the DtBox, or `min-inline-size: 0` in CSS, to remove that floor. Then decide what happens to the content, such as truncating it.

```vue demo
<!-- @wrapper -->
<dt-box inline-size="100p">
  <dt-stack gap="200">
    <dt-box inline-size="550" max-inline-size="100p" overflow="auto">
      <dt-stack direction="row" gap="100">
        <dt-box class="d-fl-basis-0 d-fl-grow1" padding="100" surface="moderate" border-radius="300">
          <dt-text as="div" truncate>quarterly-support-volume-by-region-final-v2.csv</dt-text>
        </dt-box>
        <dt-box class="d-fl-basis-0 d-fl-grow1" padding="100" surface="moderate" border-radius="300">Share</dt-box>
      </dt-stack>
    </dt-box>
    <dt-box inline-size="550" max-inline-size="100p">
      <dt-stack direction="row" gap="100">
        <dt-box class="d-fl-basis-0 d-fl-grow1" min-inline-size="0" padding="100" surface="moderate" border-radius="300">
          <dt-text as="div" truncate>quarterly-support-volume-by-region-final-v2.csv</dt-text>
        </dt-box>
        <dt-box class="d-fl-basis-0 d-fl-grow1" padding="100" surface="moderate" border-radius="300">Share</dt-box>
      </dt-stack>
    </dt-box>
  </dt-stack>
</dt-box>
```

In a column, the same floor is `min-block-size`.

## In a column

A basis follows the direction of the flex container. In a column it sets the starting height. Growing and shrinking need the column to have a height, a minimum height or a constraint from outside it; without one there's no space to share.

```vue demo
<!-- @wrapper -->
<dt-box inline-size="100p">
  <dt-box block-size="400">
    <dt-stack gap="100" class="d-h100p">
      <dt-box class="d-fl-basis-100" padding="100" surface="moderate" border-radius="300">64px tall</dt-box>
      <dt-box class="d-fl-basis-200 d-fl-grow1" padding="100" surface="moderate" border-radius="300">Starts at 128px, fills the rest</dt-box>
    </dt-stack>
  </dt-box>
</dt-box>
```

## Classes

Use `d-fl-basis-{stop}` for a [layout stop](/utilities/sizing/width.html), plus `d-fl-basis-auto` and `d-fl-basis-0`. Bare numbers are scale-indexed on a 64px base (`250` = 160px); stops ending in `px` are literal pixels.

A basis class sets `flex-basis` only. Grow and shrink keep their defaults of 0 and 1, unless another class sets them. It also wins over the [flex shorthand classes](/utilities/flex/flex-grow-shrink.html#flex): `d-fl1 d-fl-basis-200` grows, shrinks and starts at 128px.

To change a basis at a breakpoint, add the class to [postcss-responsive-variations](/utilities/responsive/breakpoints.html) and set `layer: 'dialtone.utilities'` when you use the layered Dialtone build. Repeat the basis class at any breakpoint where you use a responsive shorthand such as `md:d-fl1`, which resets the basis.

<new-utility-class-table :classes="flexBasis"></new-utility-class-table>

## On DtBox

DtBox has a `flexBasis` prop with the same values as the classes: `flex-basis="250"` in a template.

```vue demo
<!-- @wrapper -->
<dt-box inline-size="100p">
  <dt-stack direction="row" gap="100" wrap>
    <dt-box class="d-fl-grow1" flex-basis="250" padding="100" surface="moderate" border-radius="300">Search</dt-box>
    <dt-box class="d-fl-grow1" flex-basis="250" padding="100" surface="moderate" border-radius="300">Filter</dt-box>
  </dt-stack>
</dt-box>
```

Pair the prop with `d-fl-grow*` or `d-fl-shrink*`. A `d-fl*` shorthand class, such as `d-fl1`, overrides the prop.

## Further reading

- [An interactive guide to flexbox](https://www.joshwcomeau.com/css/interactive-guide-to-flexbox/) by Josh W. Comeau, for a visual walkthrough.
- [Controlling ratios of flex items](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Flexible_box_layout/Controlling_flex_item_ratios) on MDN, for how basis, grow and shrink work together.

<script setup>
  import { inject } from 'vue';
  import { extractUtilityClasses } from '@utilities';

  const utilityClassDocs = inject('utilityClassDocs');
  const flexBasis = extractUtilityClasses(utilityClassDocs, 'd-fl-basis-');
</script>
