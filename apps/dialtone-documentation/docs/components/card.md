---
title: Card
description: Container for related content, metadata, and actions.
status: ready
thumb: true
figma: planned
storybook: https://dialtone.dialpad.com/vue/?path=/story/components-card--default
keywords: ["panel", "container", "box", "d-card", "DtCard", "dt-card", "tile", "surface"]
combinator: DtCard
---

## Usage

Cards are surfaces that display content and actions on a single topic.
They should be easy to scan for relevant and actionable information. Elements, like text and images, should be placed on them in a way that clearly indicates hierarchy.

A card isn't selectable. For a form question whose options look like cards, use [choice cards](choice-card.md) (`DtChoiceCardGroup`): a form field, not a selectable card.

<dialtone-usage>
<template #do>

- To display content and actions on a single topic.
</template>

<template #dont>

- Add too many call-to-action elements to the same card. A card should only contain a single primary action.
- Inform users about important changes.
</template>

</dialtone-usage>

### Best practices

- It should only contain a single idea that may feature a call-to-action, or the option to navigate to more detailed content.
- The content of a card should be concise and offer only a preview of detailed content.
- The headings should set clear expectations about the card's purpose.

## Variants and examples

### Base

```vue demo
<dt-card class="d-w-400" header-class="h:d-bgc-moderate-opaque" content-class="h:d-bgc-moderate-opaque" footer-class="h:d-bgc-moderate-opaque">
  <template #header>
    (header slot)
  </template>
  <template #content>
    (content slot)
  </template>
  <template #footer>
    (footer slot)
  </template>
</dt-card>
```

### With header

```vue demo
<dt-card class="d-w-400">
  <template #header>
    <dt-text as="p" variant="headline-md">Lorem ipsum</dt-text>
    <dt-button
      :size="100"
      importance="clear"
      kind="muted"
      aria-label="Menu button"
    >
      <template #startIcon>
        <dt-icon-more-vertical
          size="100"
        />
      </template>
    </dt-button>
  </template>
  <template #content>
    Content slot. Lorem ipsum dolor sit amet, consectetur adipiscing elit. Donec fermentum molestie semper.
  </template>
</dt-card>
<!-- @code -->
<script setup>
import { DtCard, DtButton, DtText } from '@dialpad/dialtone/vue';
import { DtIconMoreVertical } from '@dialpad/dialtone-icons/vue';
</script>

<template>
  <dt-card class="d-w-400">
    <template #header>
      <dt-text as="p" variant="headline-md">Lorem ipsum</dt-text>
      <dt-button
        :size="100"
        importance="clear"
        kind="muted"
        aria-label="Menu button"
      >
        <template #startIcon>
          <dt-icon-more-vertical
            size="100"
          />
        </template>
      </dt-button>
    </template>
    <template #content>
      Content slot. Lorem ipsum dolor sit amet, consectetur adipiscing elit. Donec fermentum molestie semper.
    </template>
  </dt-card>
</template>
```

### With footer

```vue demo
<dt-card class="d-w-400">
  <template #content>
    Content slot. Lorem ipsum dolor sit amet, consectetur adipiscing elit. Donec fermentum molestie semper.
  </template>
  <template #footer>
    <dt-button
      importance="outlined"
      :size="200"
    >
      Button
    </dt-button>
  </template>
</dt-card>
```

### Content only

```vue demo
<dt-card class="d-w-400">
  <template #content>
    Content slot. Lorem ipsum dolor sit amet, consectetur adipiscing elit. Donec fermentum molestie semper.
  </template>
</dt-card>
```

### With header, footer and scrollable content

Install the [Scrollbar directive](scrollbar.md#usage) in your app for this example.

```vue demo
<dt-card class="d-w-400" content-class="d-pie-0">
  <template #header>
    <dt-text as="p" variant="headline-md">Lorem ipsum</dt-text>
    <dt-button
      :size="100"
      importance="clear"
      kind="muted"
      aria-label="Menu button"
    >
      <template #startIcon>
        <dt-icon-more-vertical
          size="100"
        />
      </template>
    </dt-button>
  </template>
  <template #content>
    <div class="d-h-125 d-pie-200" v-dt-scrollbar:always>Content slot. Lorem ipsum dolor sit amet, consectetur adipiscing elit. Donec fermentum molestie semper.</div>
  </template>
  <template #footer>
    <dt-button
      importance="outlined"
      :size="200"
    >
      Button
    </dt-button>
  </template>
</dt-card>
<!-- @code -->
<script setup>
import { DtCard, DtButton, DtText } from '@dialpad/dialtone/vue';
import { DtIconMoreVertical } from '@dialpad/dialtone-icons/vue';
</script>

<template>
  <dt-card class="d-w-400" content-class="d-pie-0">
    <template #header>
      <dt-text as="p" variant="headline-md">Lorem ipsum</dt-text>
      <dt-button
        :size="100"
        importance="clear"
        kind="muted"
        aria-label="Menu button"
      >
        <template #startIcon>
          <dt-icon-more-vertical
            size="100"
          />
        </template>
      </dt-button>
    </template>
    <template #content>
      <div class="d-h-125 d-pie-200" v-dt-scrollbar:always>Content slot. Lorem ipsum dolor sit amet, consectetur adipiscing elit. Donec fermentum molestie semper.</div>
    </template>
    <template #footer>
      <dt-button
        importance="outlined"
        :size="200"
      >
        Button
      </dt-button>
    </template>
  </dt-card>
</template>
```

## Vue API

<component-vue-api component-name="card" />

## Classes

At minimum, card contains body of content. It could also have header with buttons, and footer with buttons/text.

<component-class-table component-name="card"></component-class-table>

<script setup>
import { DtIconMoreVertical } from '@dialpad/dialtone-icons/vue';
</script>
