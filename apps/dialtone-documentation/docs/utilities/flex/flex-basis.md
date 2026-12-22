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

Two items need 328px to sit side by side. The top box can be up to 512px wide, which is enough for all three. The bottom one stops at 352px. Two fit, the third wraps, and `d-fl-grow1` lets it fill the new line. Narrower than 328px, each item gets its own line.

`min-inline-size` can force a wrap too, but it also stops an item from ever getting narrower than that. A basis only says where to start.

> [!INFO] DtStack lays out the row
> Keep using [DtStack](/components/stack.html) for direction, gap and wrapping. A basis goes on each child, which DtStack has no prop for.

## A starting width

The size you set is where an item begins. From there it can grow or shrink. When there's room left over, an item with `d-fl-grow1` takes a share of it. When there isn't enough room, items shrink below their basis by default. Setting a basis doesn't make an item grow.

The first row below has a basis only. The second adds `d-fl-grow1`, and the two items split whatever space is left.

```vue demo
<!-- @wrapper -->
<dt-box inline-size="100p">
  <dt-stack gap="200">
    <dt-stack direction="row" gap="100">
      <dt-box class="d-fl-basis-200" padding="100" surface="moderate" border-radius="300">Basis only</dt-box>
      <dt-box class="d-fl-basis-200" padding="100" surface="moderate" border-radius="300">Basis only</dt-box>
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

Here every item can grow. The `auto` row gives the longer label more room. The `0` row splits it evenly, as long as each item's content and `min-` and `max-` sizes fit inside its share.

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

`auto` is mostly for putting a basis back to normal at a breakpoint. Dialtone doesn't ship breakpoint versions of these classes, but you can [generate them](#classes).

## Basis and width

In a row, any basis other than `auto` replaces the width as the starting size. Both boxes below have `inline-size="100"` (64px). The first starts at 128px anyway. The second has `d-fl-basis-auto`, which keeps the 64px width.

```vue demo
<!-- @wrapper -->
<dt-box inline-size="100p">
  <dt-stack direction="row" gap="100">
    <dt-box class="d-fl-basis-200" inline-size="100" padding="100" surface="moderate" border-radius="300">128px</dt-box>
    <dt-box class="d-fl-basis-auto" inline-size="100" padding="100" surface="moderate" border-radius="300">64px</dt-box>
  </dt-stack>
</dt-box>
```

The `min-` and `max-` sizes still apply on top of the basis.

## When an item won't get smaller

By default, a long URL or an unbroken file name can hold a flex item wider than you asked for, even when its basis is `0`. That can push the whole row wider than its container.

Both file names below are set to truncate. In the first row, the name can't truncate: the item stays as wide as the full name and pushes Share out of view. The second one truncates.

The limit comes from `min-width`, which starts as `auto` on a flex item and means "no narrower than my content". Set `min-inline-size="0"` on the DtBox, or `min-inline-size: 0` in CSS, to remove it. Then decide what happens to the content, such as truncating it.

```vue demo
<!-- @wrapper -->
<dt-box inline-size="100p">
  <dt-stack gap="200">
    <dt-box inline-size="550" max-inline-size="100p" overflow="hidden">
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

## In a column

A basis follows the direction of the flex container. In a column it sets the starting height. For items to grow, the column needs spare height: give it a height or a minimum height. For them to shrink, it needs a limit, such as a height or a maximum height. A parent that sizes the column works for both. With none of these, the column is as tall as its items.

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

The content limit from above applies to height too. If an item won't shrink in a column, set `min-block-size="0"`.

## Classes

Use `d-fl-basis-{stop}` for a [layout stop](/utilities/sizing/width.html), plus `d-fl-basis-auto` and `d-fl-basis-0`. A bare number is measured against 64px: `100` is 64px and `250` is 160px. A stop ending in `px` is named for its size in pixels.

A basis class sets `flex-basis` only. Unless another class says otherwise, an item still doesn't grow (`flex-grow: 0`) and can still shrink (`flex-shrink: 1`). A basis class also wins over the [flex shorthand classes](/utilities/flex/flex-grow-shrink.html#flex): `d-fl1 d-fl-basis-200` grows, shrinks and starts at 128px.

To change a basis at a breakpoint, list the basis classes in the `classes` option of [postcss-responsive-variations](/utilities/responsive/breakpoints.html) in your own PostCSS config. On the layered Dialtone build, also set `layer: 'dialtone.utilities'`, or the breakpoint class can't override the one it replaces. If you use a breakpoint shorthand such as `md:d-fl1`, add the basis class at that breakpoint too, because the shorthand resets the basis.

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

Pair the prop with `d-fl-grow*` or `d-fl-shrink*`. A class that sets `flex` or `flex-basis`, such as `d-fl1`, `d-fl-none` or `d-fl-basis-200`, overrides the prop, and so does `d-fl-col*` on the parent.

## Further reading

- [An interactive guide to flexbox](https://www.joshwcomeau.com/css/interactive-guide-to-flexbox/) by Josh W. Comeau, for a visual walkthrough.
- [Controlling ratios of flex items](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Flexible_box_layout/Controlling_flex_item_ratios) on MDN, for how basis, grow and shrink work together.

<script setup>
  import { inject } from 'vue';
  import { extractUtilityClasses } from '@utilities';

  const utilityClassDocs = inject('utilityClassDocs');
  const flexBasis = extractUtilityClasses(utilityClassDocs, 'd-fl-basis-');
</script>
