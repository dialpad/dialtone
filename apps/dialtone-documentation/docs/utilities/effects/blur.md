---
title: Blur
description: Utilities for blurring an element or the content behind it.
keywords: ["blur", "filter", "backdrop blur", "frosted glass", "translucent surface"]
---

Both utility families use the same `--dt-blur-{stop}` tokens. For example, stop `50` applies a 4 px blur at Dialtone’s reference font size.

## Element blur

Use `d-blur-{stop}` to blur an element and its contents. For a decorative background behind readable text, apply the blur to the background element. Use `d-blur-none` to clear the blur or `d-filter-none` to clear all element filters.

```vue demo
<!-- @wrapper -->
<dt-stack direction="row" gap="400" wrap>
  <dt-stack gap="100">
    <dt-text aria-hidden="true" class="d-blur-none">Dialtone</dt-text>
    <dt-text variant="code-xs">d-blur-none</dt-text>
  </dt-stack>
  <dt-stack gap="100">
    <dt-text aria-hidden="true" class="d-blur-50">Dialtone</dt-text>
    <dt-text variant="code-xs">d-blur-50</dt-text>
  </dt-stack>
  <dt-stack gap="100">
    <dt-text aria-hidden="true" class="d-blur-100">Dialtone</dt-text>
    <dt-text variant="code-xs">d-blur-100</dt-text>
  </dt-stack>
</dt-stack>
```

## Backdrop blur

Use `d-bd-blur-{stop}` to soften the content behind an element. Apply transparency to the surface’s background color so the text and controls stay opaque. Use `d-bd-blur-none` to clear the blur or `d-bd-filter-none` to clear all backdrop filters.

```vue demo
<!-- @wrapper -->
<dt-stack direction="row" gap="200" wrap>
  <div class="d-fl-grow1 d-bar-400 d-p-300 d-bgc-secondary d-bgp-center d-bgs-cover d-bgr-none"
    style="background-image: url('../../assets/images/puffin.jpg');">
    <div class="dialtone-backdrop-blur-surface d-bd-blur-none d-bar-300 d-p-150 d-fc-primary">No blur</div>
  </div>
  <div class="d-fl-grow1 d-bar-400 d-p-300 d-bgc-secondary d-bgp-center d-bgs-cover d-bgr-none"
    style="background-image: url('../../assets/images/puffin.jpg');">
    <div class="dialtone-backdrop-blur-surface d-bd-blur-50 d-bar-300 d-p-150 d-fc-primary">4 px</div>
  </div>
  <div class="d-fl-grow1 d-bar-400 d-p-300 d-bgc-secondary d-bgp-center d-bgs-cover d-bgr-none"
    style="background-image: url('../../assets/images/puffin.jpg');">
    <div class="dialtone-backdrop-blur-surface d-bd-blur-100 d-bar-300 d-p-150 d-fc-primary">8 px</div>
  </div>
</dt-stack>
```

### Solid fallback

Start with the solid overlay surface. Add the translucent tint inside a filter support query and keep the solid fill for reduced transparency, high contrast, and forced colors. Check text and control contrast over the content that will actually appear behind the surface.

## Classes

<utility-class-table show-rendered>
  <template #content>
    <tbody>
      <tr v-for="{ name, output, rem, px } in blurClasses" :key="name">
        <th scope="row">
          <dt-text as="span" kind="code" :size="100" class="d-docsite-code">{{ name }}</dt-text>
        </th>
        <td class="d-code--sm d-ws-break-spaces">{{ output }}</td>
        <td class="d-code--sm d-fc-tertiary d-ta-right">{{ rem }}</td>
        <td class="d-code--sm d-fc-tertiary d-ta-right">{{ px }}</td>
      </tr>
    </tbody>
  </template>
</utility-class-table>

<script setup>
  import { inject } from 'vue';
  import { extractUtilityClasses } from '@utilities';

  const utilityClassDocs = inject('utilityClassDocs', {});
  const tokensDocs = inject('tokensDocs', {});
  const blurClasses = Object.entries({
    ...extractUtilityClasses(utilityClassDocs, 'd-blur-'),
    ...extractUtilityClasses(utilityClassDocs, 'd-filter-none'),
    ...extractUtilityClasses(utilityClassDocs, 'd-bd-blur-'),
    ...extractUtilityClasses(utilityClassDocs, 'd-bd-filter-none'),
  }).map(([name, output]) => {
    const stop = name.split('-').at(-1);
    const rem = tokensDocs[`--dt-blur-${stop}`]?.['base-light']?.value;
    return { name, output, rem: rem ?? '—', px: rem ? parseFloat(rem) * 10 : '—' };
  });
</script>

<style lang="less">
.dialtone-backdrop-blur-surface {
  background-color: var(--dt-color-surface-overlay);
}

@supports (backdrop-filter: blur(0)) and (background-color: color-mix(in oklch, white 90%, transparent)) {
  .dialtone-backdrop-blur-surface {
    background-color: color-mix(in oklch, var(--dt-color-surface-overlay) 80%, transparent);
  }
}

[data-dt-contrast="high"] .dialtone-backdrop-blur-surface {
  background-color: var(--dt-color-surface-overlay);
}

@layer dialtone.utilities {
  [data-dt-contrast="high"] .dialtone-backdrop-blur-surface {
    backdrop-filter: none !important;
  }
}

@media (prefers-reduced-transparency: reduce), (forced-colors: active) {
  .dialtone-backdrop-blur-surface {
    background-color: var(--dt-color-surface-overlay);
  }

  @layer dialtone.utilities {
    div.dialtone-backdrop-blur-surface {
      backdrop-filter: none !important;
    }
  }
}
</style>
