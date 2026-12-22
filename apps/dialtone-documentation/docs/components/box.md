---
title: Box
description: Primitive container for surface, border, spacing, sizing, and positioning.
status: ready
thumb: true
storybook: https://dialtone.dialpad.com/vue/?path=/story/components-box--default
keywords: ["box", "container", "surface", "padding", "border", "shadow", "radius", "sizing", "overflow", "scrollbar", "background", "spacing", "layout", "flex basis", "primitive", "elevation", "position", "positioning", "inset", "offset", "z-index", "z index", "sticky", "absolute", "relative", "fixed", "top", "right", "bottom", "left"]
combinator: DtBox
---

## Usage

```vue code-only
<dt-box> ... </dt-box>
```

DtBox complements [DtText](/components/text.html) (typography) and [DtStack](/components/stack.html) (flex layout) to form Dialtone's **primitive triad**:

* **DtBox**: what the container *is* (`surface`, `border`, `padding`, `sizing`, `positioning`)
* **DtText**: what the content *looks* like (`font`, `size`, `color`)
* **DtStack**: how children are *arranged* (`direction`, `gap`, `alignment`)

### Guidance

* Use DtBox in place of composing multiple surface utility classes (e.g., `d-bgc-*`, `d-bc-*`, `d-bar*`, `d-bs-*`, `d-p-*`, `d-ps-*`).
* Use the `as` prop to render semantic HTML elements (`section`, `nav`, `article`, `header`, etc.) for accessibility.
* DtBox is a **passive container** — it does not arrange children (use [DtStack](/components/stack.html)) or handle typography (use [DtText](/components/text.html)).
* Compose DtBox + DtStack + DtText together for structured UI surface containers.

<dialtone-usage>
<template #do>

* Use DtBox for card surfaces, info panels, content regions, and any container that needs surface styling.
* Use DtBox for common token-backed container positioning such as sticky headers, relative anchors, and logical insets.
* Compose with DtStack for layout: `<dt-box><dt-stack>...</dt-stack></dt-box>`.
* Use the `as` prop for semantic HTML: `<dt-box as="nav">`, `<dt-box as="section">`.
* Use `class` for one-off styling outside DtBox's prop surface, including responsive, calc, reset, arbitrary, or non-DtBox positioning utilities.

</template>
<template #dont>

* Don't use DtBox to lay out its children — use [DtStack](/components/stack.html) for direction, gap, alignment. A box can still set its own `flex-basis` inside one.
* Don't use DtBox for typography — use [DtText](/components/text.html) for font, size, tone.
* Don't use utility classes for properties DtBox already handles (e.g., avoid `class="d-bgc-primary"` when `surface="primary"` exists).
* Don't use DtBox positioning props as a replacement for overlay components, teleports, dialogs, or popovers.
* Don't nest DtBox deeply when a dedicated component (DtCard, DtNotice) better fits the pattern.

</template>
</dialtone-usage>

## Surface

Background surface color mapped to `--dt-color-surface-*` tokens.

```vue demo
<!-- @wrapper -->
<dt-stack direction="row" gap="200">
  <dt-box padding="200" surface="primary" border-width="100" border-radius="300">primary</dt-box>
  <dt-box padding="200" surface="secondary" border-width="100" border-radius="300">secondary</dt-box>
  <dt-box padding="200" surface="moderate" border-width="100" border-radius="300">moderate</dt-box>
  <dt-box padding="200" surface="bold" border-width="100" border-radius="300">bold</dt-box>
  <dt-box padding="200" surface="strong" border-width="100" border-radius="300">strong</dt-box>
  <dt-box padding="200" surface="overlay" border-width="100" border-radius="300">overlay</dt-box>
</dt-stack>
<!-- @code -->
<dt-box surface="{surfaceColor}">...</dt-box>
```

### Semantic surfaces

```vue demo
<!-- @wrapper -->
<dt-stack direction="row" gap="200">
  <dt-box padding="200" surface="brand" border-width="100" border-radius="300">brand</dt-box>
  <dt-box padding="200" surface="info" border-width="100" border-radius="300">info</dt-box>
  <dt-box padding="200" surface="positive" border-width="100" border-radius="300">positive</dt-box>
  <dt-box padding="200" surface="warning" border-width="100" border-radius="300">warning</dt-box>
  <dt-box padding="200" surface="critical" border-width="100" border-radius="300">critical</dt-box>
</dt-stack>
<!-- @code -->
<dt-box surface="{surfaceColor}">...</dt-box>
```

## Padding

Spacing token scale values for internal whitespace. The padding cascade resolves specific sides over axis shorthands over the all-sides shorthand.

```vue demo
<!-- @wrapper -->
<dt-stack direction="row" gap="200">
  <dt-box padding="200" surface="moderate" border-radius="300">padding="200"</dt-box>
  <dt-box padding="300" surface="moderate" border-radius="300">padding="300"</dt-box>
  <dt-box padding="400" surface="moderate" border-radius="300">padding="400"</dt-box>
</dt-stack>
<!-- @code -->
<dt-box padding="{padding}">...</dt-box>
```

### Directional padding

Override specific sides. The cascade resolves: `paddingBlockStart` > `paddingBlock` > `padding`.

```vue demo
<!-- @wrapper -->
<dt-stack gap="200">
  <dt-box padding="200" surface="moderate" border-radius="300">All sides: 200</dt-box>
  <dt-box padding="200" padding-inline="400" surface="moderate" border-radius="300">Inline override: 400</dt-box>
  <dt-box padding="200" padding-block-start="400" surface="moderate" border-radius="300">Block-start override: 400</dt-box>
</dt-stack>
```

## Border

### Border width

No visible border until a `border-width` is set. Uniform width applies to all sides.

```vue demo
<!-- @wrapper -->
<dt-stack direction="row" gap="200">
  <dt-box padding="200" surface="moderate" border-radius="300">No border</dt-box>
  <dt-box padding="200" surface="moderate" border-width="100" border-radius="300">100</dt-box>
  <dt-box padding="200" surface="moderate" border-width="200" border-radius="300">200</dt-box>
</dt-stack>
```

### Directional border width

Show borders on specific sides only.

```vue demo
<!-- @wrapper -->
<dt-stack direction="row" gap="200">
  <dt-box padding="200" surface="moderate" border-width-block-end="100">Bottom only</dt-box>
  <dt-box padding="200" surface="moderate" border-width-inline-start="200" border-color="critical">Start critical</dt-box>
  <dt-box padding="200" surface="moderate" border-width-block="100" border-width-inline="0">Block only</dt-box>
</dt-stack>
```

### Border color

Defaults to `'default'` (`--dt-color-border-default`). Only visible when a `border-width` is set.

```vue demo
<!-- @wrapper -->
<dt-stack direction="row" gap="200">
  <dt-box padding="200" surface="moderate" border-width="100" border-radius="300">default</dt-box>
  <dt-box padding="200" surface="moderate" border-width="100" border-color="subtle" border-radius="300">subtle</dt-box>
  <dt-box padding="200" surface="moderate" border-width="100" border-color="critical" border-radius="300">critical</dt-box>
  <dt-box padding="200" surface="moderate" border-width="100" border-color="positive" border-radius="300">positive</dt-box>
</dt-stack>
```

### Border radius

```vue demo
<!-- @wrapper -->
<dt-stack direction="row" gap="200" align="center">
  <dt-box padding="200" surface="moderate" border-radius="0">0</dt-box>
  <dt-box padding="200" surface="moderate" border-radius="200">200</dt-box>
  <dt-box padding="200" surface="moderate" border-radius="400">400</dt-box>
  <dt-box padding="200" surface="moderate" border-radius="pill" inline-size="200" class="d-ta-center">pill</dt-box>
  <dt-box surface="moderate" border-radius="circle" inline-size="100" block-size="100" class="d-plc-center d-ta-center">circle</dt-box>
</dt-stack>
```

## Shadow

```vue demo
<!-- @wrapper -->
<dt-stack direction="row" gap="300">
  <dt-box padding="200" surface="moderate" border-radius="300" shadow="small">small</dt-box>
  <dt-box padding="200" surface="moderate" border-radius="300" shadow="medium">medium</dt-box>
  <dt-box padding="200" surface="moderate" border-radius="300" shadow="large">large</dt-box>
  <dt-box padding="200" surface="moderate" border-radius="300" shadow="card">card</dt-box>
</dt-stack>
```

## Sizing

Maps to Dialtone's **layout token scale** (`--dt-layout-*`). Supports both fixed values and percentage tokens.

```vue demo
<!-- @wrapper -->
<dt-stack direction="row" gap="200">
  <dt-box padding="200" surface="moderate" border-radius="300" inline-size="300">300 (192px)</dt-box>
  <dt-box padding="200" surface="moderate" border-radius="300" inline-size="500">500 (320px)</dt-box>
  <dt-box padding="200" surface="moderate" border-radius="300" inline-size="50p">50p</dt-box>
</dt-stack>
```

`flex-basis` sets the size a box starts from inside a flex container, on the same layout stops plus `auto`. It doesn't take percentages. Read [Flex basis](/utilities/flex/flex-basis.html) for how it behaves.

<!-- @example {"key":"flex-basis"} -->
```vue demo
<!-- @wrapper -->
<dt-box inline-size="100p">
  <dt-stack direction="row" gap="200" wrap>
    <dt-box class="d-fl-grow1" padding="200" surface="moderate" border-radius="300" flex-basis="300">300 (192px)</dt-box>
    <dt-box class="d-fl-grow1" padding="200" surface="moderate" border-radius="300" flex-basis="300">300 (192px)</dt-box>
  </dt-stack>
</dt-box>
```

## Positioning

Use `position` prop paired with `inset` and `z-index` props to position a box. The `position` prop maps to CSS's `position` property, and the `inset` props map to CSS's logical `inset-*` properties.

Their values map to Dialtone's coordinate value set: spacing values, negative spacing values, and percentage coordinates. For example, `inset-block-start` maps to the block-start edge, aka the physical value `top`.

As a fallback, positioning CSS utilities are available: [position](/utilities/layout/position.md), [coordinates](/utilities/layout/coordinates.md), and [z-index](/utilities/layout/z-index.md).

```vue demo
<dt-box
  max-block-size="400"
  surface="secondary"
  border-width="100"
  border-color="subtle"
  scrollbar="always"
>
  <dt-box
    as="header"
    position="sticky"
    inset-block-start="0"
    z-index="navigation"
    padding="200"
    padding-block="100"
    surface="secondary"
    border-width-block-end="100"
    border-color="subtle"
  >
    <dt-stack direction="row" justify="space-between" align="center">
      <dt-text as="h2" variant="headline-md">Sticky header</dt-text>
    </dt-stack>
  </dt-box>
  <dt-box padding="100" padding-inline="200">
    <dt-stack gap="100">
      <dt-text v-for="i in 20" :key="i" variant="body-sm">Scrollable item {{ i }}</dt-text>
    </dt-stack>
  </dt-box>
</dt-box>
```

### Logical insets

The inset cascade resolves specific sides over axis shorthands over the all-sides shorthand. `inset` positions the outside edges of a positioned box; use `padding` for internal spacing. Percentage coordinate values apply only to side-specific props.

```vue demo
<dt-box position="relative" inline-size="100p" block-size="300" border-radius="300" border-width="100" border-color="subtle">
  <dt-box
    position="absolute"
    padding="200"
    border-radius="300"
    inset-block-start="100"
    inset-inline-start="100"
    surface="moderate-opaque"
  >
    <dt-text as="p" variant="body-sm">Top Left</dt-text>
  </dt-box>
  <dt-box
    position="absolute"
    padding="200"
    border-radius="300"
    inset-block-start="100"
    inset-inline-end="100"
    surface="moderate-opaque"
  >
    <dt-text as="p" variant="body-sm">Top Right</dt-text>
  </dt-box>
  <dt-box
    position="absolute"
    padding="200"
    border-radius="300"
    inset-block-end="100"
    inset-inline-end="100"
    surface="moderate-opaque"
  >
    <dt-text as="p" variant="body-sm">Bottom Right</dt-text>
  </dt-box>
  <dt-box
    position="absolute"
    padding="200"
    border-radius="300"
    inset-block-end="100"
    inset-inline-start="100"
    surface="moderate-opaque"
  >
    <dt-text as="p" variant="body-sm">Bottom Left</dt-text>
  </dt-box>
</dt-box>
```

### Z-index

The `z-index` prop maps to Dialtone's semantic z-index tokens. Stacking order depends on the element's layout context, so prefer the lowest layer that fits the container and keep overlay behavior in dedicated overlay components.

```vue demo
<dt-box position="relative" inline-size="100p" block-size="300" border-radius="300" border-width="100" border-color="subtle">
  <dt-box
    position="absolute"
    padding="200"
    border-radius="300"
    inset-block-start="400"
    inset-inline-start="500"
    surface="info"
    z-index="base1"
  >
    <dt-text as="p" variant="body-sm">Above</dt-text>
  </dt-box>
  <dt-box
    position="absolute"
    padding="200"
    border-radius="300"
    inset-block-start="100"
    inset-inline-start="100"
    surface="moderate"
  >
    <dt-text as="p" variant="body-sm">Beneath</dt-text>
  </dt-box>
</dt-box>
```

## Overflow

```vue demo
<dt-box
  surface="moderate"
  border-radius="300"
  overflow="hidden"
  inline-size="500"
  block-size="200"
  padding="200"
>
  Tall content clipped by <dt-text variant="code-sm">overflow="hidden"</dt-text>. Nemo rem ullam culpa ut laudantium repellat unde. Consequuntur cupiditate voluptatem velit rerum doloremque voluptatum commodi vitae vel inventore iusto ducimus iure? Ex fugit quae iste perferendis eaque! Alias in reiciendis suscipit facere incidunt repellendus! Voluptatibus iste nesciunt numquam consectetur suscipit unde atque tempora saepe est illum quaerat sit natus mollitia excepturi? Repellendus explicabo deserunt ipsam sint esse ab delectus beatae eligendi velit libero quasi culpa ut tenetur sunt corrupti iure suscipit magni fuga blanditiis nihil incidunt! Mollitia voluptas sed temporibus quasi.
</dt-box>
```

## Scrollbar

Integrates the `v-dt-scrollbar` directive. An inner viewport wrapper is inserted automatically, solving the [Custom Scrollbar's](/components/scrollbar.html) single-child constraint.

It needs the [scrollbar setup](/components/scrollbar.html#usage) once in your app: `app.use(DtScrollbarDirective)` and the overlayscrollbars stylesheet. Without the directive, the box keeps the native scrollbar, and in development the console says so.

```vue demo
<dt-box
  padding="200"
  border-width="100"
  border-radius="300"
  scrollbar="always"
  block-size="300"
>
  <dt-stack gap="100">
    <dt-text v-for="i in 20" :key="i" variant="body-sm">Scrollable item {{ i }}</dt-text>
  </dt-stack>
</dt-box>
```

## Render as

Use the `as` prop to render semantic HTML elements for accessibility.

```vue demo
<!-- @wrapper -->
<dt-stack gap="200">
  <dt-box as="section" padding="200" surface="moderate" border-radius="300">as="section"</dt-box>
  <dt-box as="nav" padding="200" surface="moderate" border-radius="300">as="nav"</dt-box>
  <dt-box as="article" padding="200" surface="moderate" border-radius="300">as="article"</dt-box>
</dt-stack>
```

## Examples

### Card

```vue demo
<dt-box
  padding="300"
  surface="primary"
  border-width="100"
  border-radius="400"
  shadow="card"
>
  <dt-stack gap="200">
    <dt-text as="h3" variant="headline-md">Card title</dt-text>
    <dt-text variant="body-sm">Card body content with supporting text.</dt-text>
  </dt-stack>
</dt-box>
```

### Composed layout

```vue demo
<dt-box
  padding="200"
  surface="primary"
  border-width="100"
  border-radius="400"
>
  <dt-stack gap="200">
    <dt-stack direction="row" justify="space-between" align="baseline">
      <dt-text as="h2" variant="headline-lg">Title</dt-text>
      <dt-button size="200">Action</dt-button>
    </dt-stack>
    <dt-stack direction="row" gap="200">
      <dt-box class="d-fl1" padding="200" surface="secondary" border-width="100" border-color="subtle" border-radius="300">
        <dt-text as="p" align="center" tone="muted">Box 1</dt-text>
      </dt-box>
      <dt-box class="d-fl1" padding="200" surface="secondary" border-width="100" border-color="subtle" border-radius="300">
        <dt-text as="p" align="center" tone="muted">Box 2</dt-text>
      </dt-box>
      <dt-box class="d-fl1" padding="200" surface="secondary" border-width="100" border-color="subtle" border-radius="300">
        <dt-text as="p" align="center" tone="muted">Box 3</dt-text>
      </dt-box>
    </dt-stack>
  </dt-stack>
</dt-box>
```

## Accessibility

* Use the `as` prop to render appropriate semantic elements — `nav` for navigation, `section` for thematic content, `article` for self-contained content.
* DtBox does not add any implicit ARIA role. The rendered element's native semantics determine how screen readers interpret it.
* When using `as="nav"` or `as="section"`, consider adding `aria-label` to provide an accessible name for the landmark region.
* The scrollbar integration preserves native keyboard scrolling behavior.

## Vue API

<component-vue-api component-name="box" />

## Classes

<component-class-table component-name="box" />
