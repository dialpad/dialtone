---
title: Components
description: Reusable components solving common UI needs, designed and built to be assembled in countless combinations.
keywords: ["vue components", "ui components", "storybook", "figma"]
no_preview: true
next:
  text: Component Status
  link: /components/status/
---

<div v-if="$page.newestComponents?.length">

## Newest components

<DtBox class="d-d-grid d-g-300 md:d-g-cols3 d-mbe-400">
  <DtLink v-for="card in $page.newestComponents" :key="card.link" :to="card.link" tone="muted" :underline="false" class="d-d-block d-bar-400 h:d-td-none">
    <DtStack direction="row" gap="200">
      <DtBox :padding="viewport.pick({ default: '100', md: '200' })" border-width="100" border-color="subtle" border-radius="400" surface="secondary">
        <DtStack>
          <dt-icon class="d-fc-tertiary" name="component" :size="viewport.pick({ default: '300', md: '500' })" />
        </DtStack>
      </DtBox>
      <DtStack>
        <dt-text as="h3" kind="headline" size="200">{{ card.label }}</dt-text>
        <dt-text as="p" kind="body" size="200" wrap="pretty">{{ card.description }}</dt-text>
      </DtStack>
    </DtStack>
  </DtLink>
</DtBox>

</div>

## All components

<overview :pages="$page.enhancedFrontmatter" />

<script setup>
import { useViewportBreakpoints } from '@composables/useViewportBreakpoints.js';

const viewport = useViewportBreakpoints();
</script>
