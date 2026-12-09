---
title: Pagination
description: Navigation for moving through large sets of paged content.
status: ready
thumb: true
storybook: https://dialtone.dialpad.com/vue/?path=/story/components-pagination--default
figma_url: https://www.figma.com/design/W58r5BkO8qTw3vem9YieJd/DT9-Component-Library--Rebrand-2025-?node-id=10984-76640
keywords: ["pager", "page navigation", "page numbers", "d-pagination", "DtPagination", "dt-pagination", "paging", "page control"]
combinator: DtPagination
---

## Variants

### With Active Page

```vue demo
<dt-pagination
  :total-pages="25"
  :active-page="5"
/>
```

### With v-model

Bind the current page with `v-model:active-page`. `update:activePage` is emitted before `change`, so a `@change` handler already sees the new page. It is also emitted, without `change`, when `total-pages` drops below the current page and the component moves to the last page.

```vue demo
<!-- @wrapper -->
<dt-stack gap="400">
  <dt-pagination
    v-model:active-page="activePage"
    :total-pages="25"
    aria-label="Pagination with v-model"
  />
  <p>Page {{ activePage }} of 25</p>
</dt-stack>
<!-- @code -->

<template>
  <dt-stack gap="400">
    <dt-pagination
      v-model:active-page="activePage"
      :total-pages="25"
      aria-label="Pagination with v-model"
    />
    <p>Page {{ activePage }} of 25</p>
  </dt-stack>
</template>

<script setup>
import { ref } from 'vue'
import { DtPagination, DtStack } from '@dialpad/dialtone/vue'

const activePage = ref(3)
</script>
```

### With Max-Visible

```vue demo
<dt-pagination
  :total-pages="25"
  :max-visible="7"
/>
```

## Vue API

<component-vue-api component-name="pagination" />

<script setup>
import { ref } from 'vue'

const activePage = ref(3)
</script>
