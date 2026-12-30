---
title: Divide color
description: Utilities for controlling the border color between an element's child items.
keywords: ["divider color","separator color","divide colour"]
---

## Vertical dividers

Use `d-divide-y{n}` to create a divider between an element's child items.

```vue demo
<dt-stack class="d-divide-y d-divide-default d-w100p">
  <dt-stack direction="row" align="center" justify="center" class="d-p-200">1</dt-stack>
  <dt-stack direction="row" align="center" justify="center" class="d-p-200">2</dt-stack>
  <dt-stack direction="row" align="center" justify="center" class="d-p-200">3</dt-stack>
</dt-stack>
```

## Horizontal dividers

Use `d-divide-x{n}` to create a divider between an element's child items.

```vue demo
<dt-stack direction="row" class="d-divide-x d-divide-default d-w100p">
  <dt-stack direction="row" align="center" justify="center" class="d-w100p d-p-200">1</dt-stack>
  <dt-stack direction="row" align="center" justify="center" class="d-w100p d-p-200">2</dt-stack>
  <dt-stack direction="row" align="center" justify="center" class="d-w100p d-p-200">3</dt-stack>
</dt-stack>
```

## Shell colors

Use shell colors for app chrome on the shell surface, such as a top bar, rail or sidebar, not for page content. Divide color classes have no hover prefix, so this example puts `h:` on the background of each row.

```vue demo
<dt-stack class="d-bgc-shell-default d-fc-shell-primary d-divide-y d-divide-shell-default d-w100p">
  <div class="d-p-200 h:d-bgc-shell-action-muted-hover">Inbox</div>
  <div class="d-p-200 h:d-bgc-shell-action-muted-hover">Channels</div>
</dt-stack>
```

## Classes

<new-utility-class-table :classes="divideColors">
  <template #example="{ className }">
    <dt-stack direction="row" class="d-fl-shrink0 d-size-75 d-w-50 d-ta-center" :class="[
        className.startsWith('d-divide-x') ? 'd-divide-x d-fl-col2' : 'd-divide-y d-fd-column',
        className
      ]">
      <dt-stack direction="row" align="center" justify="center">1</dt-stack>
      <dt-stack direction="row" align="center" justify="center">2</dt-stack>
    </dt-stack>
  </template>
</new-utility-class-table>

<script setup>
  import { inject } from 'vue';
  import { extractUtilityClasses } from '@utilities';

  const utilityClassDocs = inject('utilityClassDocs');
  const divideColors = extractUtilityClasses(utilityClassDocs, 'd-divide-');
</script>
