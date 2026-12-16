---
title: Align content
description: Utilities for setting how rows are distributed along its cross axis. This property only works when a parent container has more than one line.
keywords: ["flexbox", "cross axis", "flex wrap"]
---

> [!WARNING] Use DtStack in favor of flex CSS utilities
> Use the [DtStack](/components/stack) component for most Flex-based layout implementations. View [Migrating from flex CSS utilities to DtStack](/guides/migration/flex-to-stack/) for more details.

## Flex start

Use `d-ac-flex-start` to pack multiple rows against the start of the element's cross axis. This is the default value.

```vue demo
<div class="d-fl-col3 d-g-200 d-fw-wrap d-ac-flex-start d-p-100 d-w100p d-bar-400 d-bgc-moderate d-hmn-500">
  <dt-stack direction="row" align="center" justify="center" class="d-p-200 d-h-100 d-bgc-moderate-opaque d-bar-300">1</dt-stack>
  <dt-stack direction="row" align="center" justify="center" class="d-p-200 d-h-100 d-bgc-moderate-opaque d-bar-300">2</dt-stack>
  <dt-stack direction="row" align="center" justify="center" class="d-p-200 d-h-100 d-bgc-moderate-opaque d-bar-300">3</dt-stack>
  <dt-stack direction="row" align="center" justify="center" class="d-p-200 d-h-100 d-bgc-moderate-opaque d-bar-300">4</dt-stack>
  <dt-stack direction="row" align="center" justify="center" class="d-p-200 d-h-100 d-bgc-moderate-opaque d-bar-300">5</dt-stack>
</div>
```

## Center

Use `d-ac-center` to pack rows along the center of the element's cross axis.

```vue demo
<div class="d-fl-col3 d-g-200 d-fw-wrap d-ac-center d-p-100 d-w100p d-bar-400 d-bgc-moderate d-hmn-500">
  <dt-stack direction="row" align="center" justify="center" class="d-p-200 d-h-100 d-bgc-moderate-opaque d-bar-300">1</dt-stack>
  <dt-stack direction="row" align="center" justify="center" class="d-p-200 d-h-100 d-bgc-moderate-opaque d-bar-300">2</dt-stack>
  <dt-stack direction="row" align="center" justify="center" class="d-p-200 d-h-100 d-bgc-moderate-opaque d-bar-300">3</dt-stack>
  <dt-stack direction="row" align="center" justify="center" class="d-p-200 d-h-100 d-bgc-moderate-opaque d-bar-300">4</dt-stack>
  <dt-stack direction="row" align="center" justify="center" class="d-p-200 d-h-100 d-bgc-moderate-opaque d-bar-300">5</dt-stack>
</div>
```

## Flex end

Use `d-ac-flex-end` to rack rows against the end of the element's main axis.

```vue demo
<div class="d-fl-col3 d-fw-wrap d-g-200 d-ac-flex-end d-p-100 d-w100p d-bar-400 d-bgc-moderate d-hmn-500">
  <dt-stack direction="row" align="center" justify="center" class="d-p-200 d-h-100 d-bgc-moderate-opaque d-bar-300">1</dt-stack>
  <dt-stack direction="row" align="center" justify="center" class="d-p-200 d-h-100 d-bgc-moderate-opaque d-bar-300">2</dt-stack>
  <dt-stack direction="row" align="center" justify="center" class="d-p-200 d-h-100 d-bgc-moderate-opaque d-bar-300">3</dt-stack>
  <dt-stack direction="row" align="center" justify="center" class="d-p-200 d-h-100 d-bgc-moderate-opaque d-bar-300">4</dt-stack>
  <dt-stack direction="row" align="center" justify="center" class="d-p-200 d-h-100 d-bgc-moderate-opaque d-bar-300">5</dt-stack>
</div>
```

## Space around

Use `d-ac-space-around` to pack rows along the element's cross axis so that there is an equal amount of space on each side of the item. This effectively takes all available space, divides it for each row, placing half of alotted space on either side of the row. This is why the space appears doubled for interior rows versus end rows.

```vue demo
<div class="d-fl-col3 d-fw-wrap d-g-200 d-ac-space-around d-bgc-red-100 d-p-100 d-w100p d-bar-400 d-bgc-moderate d-hmn-500">
  <dt-stack direction="row" align="center" justify="center" class="d-p-200 d-h-100 d-bgc-moderate-opaque d-bar-300">1</dt-stack>
  <dt-stack direction="row" align="center" justify="center" class="d-p-200 d-h-100 d-bgc-moderate-opaque d-bar-300">2</dt-stack>
  <dt-stack direction="row" align="center" justify="center" class="d-p-200 d-h-100 d-bgc-moderate-opaque d-bar-300">3</dt-stack>
  <dt-stack direction="row" align="center" justify="center" class="d-p-200 d-h-100 d-bgc-moderate-opaque d-bar-300">4</dt-stack>
  <dt-stack direction="row" align="center" justify="center" class="d-p-200 d-h-100 d-bgc-moderate-opaque d-bar-300">5</dt-stack>
</div>
```

## Space between

Use `d-ac-space-between` to distribute rows along the element's cross axis so that there is an equal amount of space between each row without inserting any space between the first or last object.

```vue demo
<div class="d-fl-col3 d-fw-wrap d-g-200 d-ac-space-between d-p-100 d-w100p d-bar-400 d-bgc-moderate d-hmn-500">
  <dt-stack direction="row" align="center" justify="center" class="d-m-100 d-p-200 d-h-100 d-bgc-moderate-opaque d-bar-300">1</dt-stack>
  <dt-stack direction="row" align="center" justify="center" class="d-m-100 d-p-200 d-h-100 d-bgc-moderate-opaque d-bar-300">2</dt-stack>
  <dt-stack direction="row" align="center" justify="center" class="d-m-100 d-p-200 d-h-100 d-bgc-moderate-opaque d-bar-300">3</dt-stack>
  <dt-stack direction="row" align="center" justify="center" class="d-m-100 d-p-200 d-h-100 d-bgc-moderate-opaque d-bar-300">4</dt-stack>
  <dt-stack direction="row" align="center" justify="center" class="d-m-100 d-p-200 d-h-100 d-bgc-moderate-opaque d-bar-300">5</dt-stack>
</div>
```

## Space evenly

Use `d-ac-space-evenly` to distribute rows along the element's cross axis so that there is an equal amount of space on each side of the rows, but unlike `d-ac-space-around` the space visually looks evenly distributed between objects.

```vue demo
<div class="d-fl-col3 d-fw-wrap d-g-200 d-ac-space-evenly d-p-100 d-w100p d-bar-400 d-bgc-moderate d-hmn-500">
  <dt-stack direction="row" align="center" justify="center" class="d-m-100 d-p-200 d-h-100 d-bgc-moderate-opaque d-bar-300">1</dt-stack>
  <dt-stack direction="row" align="center" justify="center" class="d-m-100 d-p-200 d-h-100 d-bgc-moderate-opaque d-bar-300">2</dt-stack>
  <dt-stack direction="row" align="center" justify="center" class="d-m-100 d-p-200 d-h-100 d-bgc-moderate-opaque d-bar-300">3</dt-stack>
  <dt-stack direction="row" align="center" justify="center" class="d-m-100 d-p-200 d-h-100 d-bgc-moderate-opaque d-bar-300">4</dt-stack>
  <dt-stack direction="row" align="center" justify="center" class="d-m-100 d-p-200 d-h-100 d-bgc-moderate-opaque d-bar-300">5</dt-stack>
  <dt-stack direction="row" align="center" justify="center" class="d-m-100 d-p-200 d-h-100 d-bgc-moderate-opaque d-bar-300">6</dt-stack>
</div>
```

<script setup>
import { alignContent } from '@data/flex.json';
</script>

## Classes

<utility-class-table>
 <template #content>
    <tbody>
      <tr v-for="{ class: className, output, deprecated } in alignContent" >
        <th scope="row" class="d-code--sm d-docsite-code">.d-{{ className }} <dt-badge v-if="deprecated" variant="critical" class="d-ff-sans">Deprecated</dt-badge></th>
        <td class="d-code--sm">{{ output }}</td>
      </tr>
    </tbody>
  </template>
</utility-class-table>
