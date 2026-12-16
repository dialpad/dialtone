---
title: Align self
description: Utilities for setting how an element's is aligned along a parent's cross axis.
keywords: ["flexbox", "cross axis", "override"]
---

> [!WARNING] Use DtStack in favor of flex CSS utilities
> Use the [DtStack](/components/stack) component for most Flex-based layout implementations. View [Migrating from flex CSS utilities to DtStack](/guides/migration/flex-to-stack/) for more details.

## Stretch

Use `d-as-stretch` to stretch an item along a parent's cross axis.

```vue demo
<dt-stack direction="row" align="start" class="d-p-100 d-w100p d-bar-400 d-bgc-moderate d-hmn-350">
  <dt-stack direction="row" align="center" justify="center" class="d-fl1 d-m-100 d-p-200 d-bgc-moderate-opaque d-bar-300">1</dt-stack>
  <dt-stack direction="row" align="center" justify="center" class="d-fl1 d-as-stretch d-m-100 d-p-200 d-bgc-bold-opaque d-bar-300">2</dt-stack>
  <dt-stack direction="row" align="center" justify="center" class="d-fl1 d-m-100 d-p-200 d-bgc-moderate-opaque d-bar-300">3</dt-stack>
</dt-stack>
```

## Flex start

Use `d-as-flex-start` to align an item to the start of the parent's cross axis.

```vue demo
<dt-stack direction="row" class="d-p-100 d-w100p d-bar-400 d-bgc-moderate d-hmn-350">
  <dt-stack direction="row" align="center" justify="center" class="d-fl1 d-m-100 d-p-200 d-bgc-moderate-opaque d-bar-300">1</dt-stack>
  <dt-stack direction="row" align="center" justify="center" class="d-fl1 d-as-flex-start d-m-100 d-p-200 d-bgc-bold-opaque d-bar-300">2</dt-stack>
  <dt-stack direction="row" align="center" justify="center" class="d-fl1 d-m-100 d-p-200 d-bgc-moderate-opaque d-bar-300">3</dt-stack>
</dt-stack>
```

## Center

Use `d-as-center` to align an item along the center of the parent's cross axis.

```vue demo
<dt-stack direction="row" class="d-p-100 d-w100p d-bar-400 d-bgc-moderate d-hmn-350">
  <dt-stack direction="row" align="center" justify="center" class="d-fl1 d-m-100 d-p-200 d-bgc-moderate-opaque d-bar-300">1</dt-stack>
  <dt-stack direction="row" align="center" justify="center" class="d-fl1 d-as-center d-m-100 d-p-200 d-bgc-bold-opaque d-bar-300">2</dt-stack>
  <dt-stack direction="row" align="center" justify="center" class="d-fl1 d-m-100 d-p-200 d-bgc-moderate-opaque d-bar-300">3</dt-stack>
</dt-stack>
```

## Flex end

Use `d-as-flex-end` to align an item from the end of the parent's cross axis.

```vue demo
<dt-stack direction="row" class="d-p-100 d-w100p d-bar-400 d-bgc-moderate d-hmn-350">
  <dt-stack direction="row" align="center" justify="center" class="d-fl1 d-m-100 d-p-200 d-bgc-moderate-opaque d-bar-300">1</dt-stack>
  <dt-stack direction="row" align="center" justify="center" class="d-fl1 d-as-flex-end d-m-100 d-p-200 d-bgc-bold-opaque d-bar-300">2</dt-stack>
  <dt-stack direction="row" align="center" justify="center" class="d-fl1 d-m-100 d-p-200 d-bgc-moderate-opaque d-bar-300">3</dt-stack>
</dt-stack>
```

<script setup>
  import { alignSelf } from '@data/flex.json';
</script>

## Classes

<utility-class-table>
  <template #content>
    <tbody>
      <tr v-for="{ class: className, output, deprecated } in alignSelf" >
        <th scope="row" class="d-code--sm d-docsite-code">.d-{{ className }} <dt-badge v-if="deprecated" variant="critical" class="d-ff-sans">Deprecated</dt-badge></th>
        <td class="d-code--sm">{{ output }}</td>
      </tr>
    </tbody>
</template>
</utility-class-table>
