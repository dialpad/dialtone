---
title: Icon
description: Customizable symbols for actions, objects, status, and navigation.
status: ready
thumb: true
storybook: https://dialtone.dialpad.com/vue/?path=/story/components-icon--default
figma_url: https://www.figma.com/file/zz40wi0uW9MvaJ5RuhcRZR/DT-Core%3A-Icons-7?node-id=1473%3A3757&viewport=-168%2C479%2C1&t=OhX4ilCDvb7Tqkx4-11
keywords: ["svg","glyph","symbol","d-icon","DtIcon","dt-icon"]
combinator: DtIcon
---

Check out our complete icon collection in the [icon catalog](/foundations/icons/index.md#icon-catalog).

## Usage

Here is an example that demonstrates how you can use the icon component in your project:

### With tree shaking (preferred)

```js
import { DtIconUserPlus } from '@dialpad/dialtone-icons/vue';

<template>
  <dt-icon-user-plus size="500" />
</template>
```

### Without tree shaking (deprecated)

Convert static `name` usage with the [DtIcon to icon components migration](/guides/migration/icon-components/).

```js
import { DtIcon } from '@dialpad/dialtone/vue'

<template>
  <dt-icon name="user-plus" size="500" />
</template>
```

## Changing sizes

<div class="d-d-grid d-g-300 d-g-cols1 md:d-g-cols3 d-ai-center">

Adjust the size using the `size` prop. Note that sizes 600, 700, and 800 are exclusively for devices.

<div class="d-gc2">

```vue demo-only
<div class="d-d-grid d-g-300 d-g-cols1 md:d-g-cols2 d-w100p">
  <dt-stack direction="row" align="center" justify="center">
    <dt-icon-settings :size="selectedSize" />
  </dt-stack>
  <dt-select-menu label="Size" :options="sizeValues" v-model="selectedSize" />
</div>
```

```js
<dt-icon-settings size="500" />
```

</div>
</div>

## Changing color

<div class="d-d-grid d-g-300 d-g-cols1 md:d-g-cols3 d-ai-center">

The icon's color inherits from the parent's foreground color.

<div class="d-gc2">

```vue demo-only
<div class="d-d-grid d-g-300 d-g-cols1 md:d-g-cols2 d-w100p">
<dt-stack direction="row" align="center" justify="center">
  <dt-stack :class="selectedColor" direction="row" gap="300">
    <dt-icon-settings size="300" />
    <dt-text>Settings</dt-text>
  </dt-stack>
</dt-stack>
<dt-select-menu label="Color" :options="iconColors" v-model="selectedColor" />
</div>
```

```html
<dt-stack class="d-fc-positive" direction="row" gap="300">
  <dt-icon-settings size="300" />
  <dt-text>Settings</dt-text>
</dt-stack>
```

</div>
</div>

<div class="d-d-grid d-g-300 d-g-cols1 md:d-g-cols3 d-ai-center">

When setting the color of an icon take these into consideration:

<div class="d-gc1 d-as-start">
  <dt-stack
    direction="row"
    align="center"
    class="d-p-200 d-hmn-250 d-bar-400 d-of-x-auto d-of-y-hidden"
    style="background: var(--dt-color-purple-100)"
    tabindex="0"
    role="region"
    aria-label="Matching icon and text colors"
  >
  <dt-stack direction="row" as="section" gap="100" class="d-bgc-primary d-bc-default d-bar-600 d-py-100 d-px-200 d-w100p d-wmn-max-content">
    <dt-stack direction="row" as="section" gap="300" class="d-fl1">
      <dt-icon name="headphones" size="300" ariaLabel="Headphones icon" />
      <dt-text kind="body" truncate class="d-w100p d-wmx-150">AI Contact Center</dt-text>
    </dt-stack>
    <dt-stack direction="row" as="section" gap="300">
      <dt-icon class="d-fc-positive" name="bell" size="200" ariaLabel="Bell Icon" />
      <dt-text kind="body" :size="200" tone="positive">Available</dt-text>
    </dt-stack>
  </dt-stack>
  </dt-stack>

- Match the icon color with the text color when pairing them.
- All icons are monochrome.

</div>

<div class="d-gc1 d-as-start">
  <dt-stack
    direction="row"
    align="center"
    class="d-bgc-critical-subtle-opaque d-p-200 d-hmn-250 d-bar-400 d-of-x-auto d-of-y-hidden"
    tabindex="0"
    role="region"
    aria-label="Mismatched icon and text colors"
  >
  <dt-stack direction="row" as="section" gap="100" class="d-bgc-primary d-bc-default d-bar-600 d-py-100 d-px-200 d-w100p d-wmn-max-content">
  <dt-stack direction="row" as="section" gap="300" class="d-fl1">
    <dt-icon name="headphones" size="300" ariaLabel="Headphones icon" />
    <dt-text kind="body" truncate class="d-w100p d-wmx-150">AI Contact Center</dt-text>
  </dt-stack>
  <dt-stack direction="row" as="section" gap="300">
    <dt-icon class="d-fc-critical" name="bell" size="200" ariaLabel="Bell Icon" />
    <dt-text kind="body" :size="200" tone="positive">Available</dt-text>
  </dt-stack>
  </dt-stack>
  </dt-stack>

- Don't use different colors for text and icons.
- Don't use more than one color within an icon.

</div>
</div>

## Icon and text alignment

<div class="d-d-grid d-g-300 d-g-cols1 md:d-g-cols3 d-ai-center">

We encourage utilizing the [Stack component](/components/stack.md) for aligning elements both horizontally and vertically.

<div class="d-gc2">

```vue demo-only
<div class="d-d-grid d-g-300 d-g-cols1 md:d-g-cols2 d-w100p">
  <dt-stack direction="row" align="center" justify="center">
    <dt-stack :direction="selectedDirection" class="d-fl-center" gap="300">
    <dt-icon-settings size="300" />
    <dt-text>Settings</dt-text>
    </dt-stack>
  </dt-stack>
  <dt-select-menu label="Direction" :options="stackDirection" v-model="selectedDirection" />
</div>
```

```html
<dt-stack direction="row" class="d-fl-center" gap="300">
  <dt-icon-settings size="300" />
  <dt-text>Settings</dt-text>
</dt-stack>
```

</div>
</div>

## Accessibility

- If the icon serves a purpose beyond its visual representation, provide a clear description in the `aria-label` prop. This ensures all users understand its function, regardless of how they interact with it, e.g: `<dt-icon-settings aria-label="Edit your profile" />`

- Icons contrast guidelines are the same as Typography.

- Avoid using icons as clickable elements; instead, use the [Icon Button](/components/button.md#icon-only) for interactive actions.

## Sizes

Dialtone provides eight sizes for icons. Each of the sizes represents the width and a height the icon is going to have:

<div class="d-bar-400 d-ba d-bc-subtle">
  <table class="d-table dialtone-doc-table">
    <thead>
      <tr>
        <th scope="col" colspan="2">Size</th>
        <th scope="col">Dimensions</th>
        <th scope="col">Class</th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="{size, width_height, className } in sizes">
        <th scope="row">{{ size }}</th>
        <td class="d-ta-center">
          <dt-icon name="inbox" :size="size" />
        </td>
        <td><dt-text kind="code" :size="200">{{ width_height }}</dt-text></td>
        <td><dt-text kind="code" :size="200">.{{ className }}</dt-text></td>
      </tr>
    </tbody>
  </table>
</div>

## Vue API

<component-vue-api component-name="icon" />

<script setup>
  import { ref } from 'vue';
  import sizes from '@data/icons-sizes.json';
  import { DtIconUserPlus, DtIconSettings } from '@dialpad/dialtone-icons/vue';

  const sizeValues = sizes.map(item => ({ value: item.size, label: item.size }));

  const iconListOptions = [
    { value: 'user-plus', label: 'User Plus' },
    { value: 'flame', label: 'Flame' },
    { value: 'heart', label: 'Heart' },
    { value: 'credit-card', label: 'Credit Card' }
  ];

  const iconColors = [
    { value: 'd-fc-positive', label: 'd-fc-positive' },
    { value: 'd-fc-critical', label: 'd-fc-critical' },
    { value: 'd-fc-primary', label: 'd-fc-primary' },
  ];

  const stackDirection = [
    { value: 'row', label: 'row' },
    { value: 'column', label: 'column'}
  ];

  const selectedIcon = ref('settings');
  const selectedSize = ref('500');
  const selectedColor = ref('d-fc-positive');
  const selectedDirection = ref('row');

</script>
