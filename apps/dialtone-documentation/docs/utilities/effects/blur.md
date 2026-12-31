---
title: Blur
description: Utilities for blurring the content behind an element or the element itself.
keywords: ["blur", "filter", "backdrop blur", "frosted glass", "translucent surface"]
---

Both utility families use the same `--dt-blur-{stop}` tokens. For example, stop `50` applies a 4 px blur at Dialtone’s reference font size. An active filter utility sets the CSS filter list for that property. If your own CSS sets a separate filter list, put the blur on a different element to preserve both.

## Backdrop blur

Use `d-bd-blur-{stop}` to soften the content behind an element. The example below uses a [solid fallback](#solid-fallback) to keep the text readable when browser support or accessibility settings prevent a translucent overlay. Use `d-bd-blur-none` to clear the blur set by Dialtone utilities. Use `d-bd-filter-none` to clear the entire backdrop filter.

```vue demo
<!-- @wrapper -->
<dt-stack direction="row" gap="200" wrap>
  <dt-box
    inline-size="300"
    border-radius="400"
    overflow="hidden"
    surface="secondary"
    class="d-d-grid d-g-cols1 d-fl-grow1"
  >
    <img class="d-gcs1 d-grs1 d-w100p d-h-auto" src="/assets/images/puffin.jpg" alt="" width="1024" height="681">
    <dt-box
      border-radius="350"
      padding="100"
      class="d-gcs1 d-grs1 d-d-grid d-pli-center d-ta-center d-m-300 backdrop-blur-surface d-fc-primary d-bd-blur-none"
    >
      No blur
    </dt-box>
  </dt-box>
  <dt-box
    inline-size="300"
    border-radius="400"
    overflow="hidden"
    surface="secondary"
    class="d-d-grid d-g-cols1 d-fl-grow1"
  >
    <img class="d-gcs1 d-grs1 d-w100p d-h-auto" src="/assets/images/puffin.jpg" alt="" width="1024" height="681">
    <dt-box
      border-radius="350"
      padding="100"
      class="d-gcs1 d-grs1 d-d-grid d-pli-center d-ta-center d-m-300 backdrop-blur-surface d-fc-primary d-bd-blur-50"
    >
      4 px
    </dt-box>
  </dt-box>
  <dt-box
    inline-size="300"
    border-radius="400"
    overflow="hidden"
    surface="secondary"
    class="d-d-grid d-g-cols1 d-fl-grow1"
  >
    <img class="d-gcs1 d-grs1 d-w100p d-h-auto" src="/assets/images/puffin.jpg" alt="" width="1024" height="681">
    <dt-box
      border-radius="350"
      padding="100"
      class="d-gcs1 d-grs1 d-d-grid d-pli-center d-ta-center d-m-300 backdrop-blur-surface d-fc-primary d-bd-blur-100"
    >
      8 px
    </dt-box>
  </dt-box>
</dt-stack>
```

### Solid fallback

In circumstances where backdrop blur is not supported, details in the image can show through a translucent overlay and make the text hard to read. A solid overlay fallback keeps text contrast consistent even when the image changes.

The example starts with a solid overlay and switches to 85% opacity only when the browser supports backdrop blur and color mixing. The overlay stays solid in high contrast and forced colors modes, or when the browser reports a preference for reduced transparency. Check text and control contrast against the backgrounds users will see.

Include the following CSS for the custom `backdrop-blur-surface` class used in this example.

```css
.backdrop-blur-surface {
  background-color: var(--dt-color-surface-overlay);
}

@supports (backdrop-filter: blur(0)) and (background-color: color-mix(in oklch, white 85%, transparent)) {
  .backdrop-blur-surface {
    background-color: color-mix(in oklch, var(--dt-color-surface-overlay) 85%, transparent);
  }
}

[data-dt-contrast="high"] .backdrop-blur-surface {
  background-color: var(--dt-color-surface-overlay);
}

@media (prefers-reduced-transparency: reduce), (prefers-contrast: more), (forced-colors: active) {
  .backdrop-blur-surface {
    background-color: var(--dt-color-surface-overlay);
  }
}
```

## Element blur

Use `d-blur-{stop}` to blur an element and its contents. For a decorative background behind readable text, apply the blur to the background element. Use `d-blur-none` to clear the blur set by Dialtone utilities. Use `d-filter-none` to clear the entire element filter.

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

## Layout and performance

Use `d-bd-blur-0` or `d-blur-0` for a zero-radius blur that keeps the filter active. Use `d-bd-blur-none` or `d-blur-none` to remove only blur from the filter list. Use `d-bd-filter-none` or `d-filter-none` to clear the entire filter.

If a component already has a filter, removing the active blur class restores it. When both the blur class and its blur-only reset are present, browsers that support [`revert-rule`](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Values/revert-rule) restore the component filter once all Dialtone effects are cleared. Older browsers can clear the component filter too.

Filters create a stacking context and can change the containing block for fixed or absolutely positioned descendants. Put blur on a dedicated visual element when overlays or fixed controls need to stay positioned relative to the viewport. A filtered ancestor can also limit which content a nested backdrop filter sees. Use the smallest radius that achieves the effect when the backdrop is large, moving, or repeated.

## Classes

<utility-class-table show-rendered>
  <template #content>
    <tbody>
      <tr v-for="{ name, output, rem } in blurClasses" :key="name">
        <th scope="row" class="d-code--sm d-docsite-code d-ws-nowrap">.{{ name }}</th>
        <td class="d-code--sm d-ws-break-spaces d-wmn-500">{{ output }}</td>
        <template v-if="rem">
          <td class="d-code--sm d-fc-tertiary d-ta-right">{{ rem }}</td>
          <td class="d-code--sm d-fc-tertiary d-ta-right">{{ parseFloat(rem) * 10 }}</td>
        </template>
        <template v-else>
          <td class="d-fc-muted d-fs-100 d-ta-center">N/A</td>
          <td class="d-fc-muted d-fs-100 d-ta-center">N/A</td>
        </template>
      </tr>
    </tbody>
  </template>
</utility-class-table>

<script setup>
  import { inject } from 'vue';
  import { compareBlurUtilityGroups, describeBlurUtility } from '@utilities';

  const utilityClassDocs = inject('utilityClassDocs', {});
  const tokensDocs = inject('tokensDocs', {});
  const blurClasses = Object.entries(utilityClassDocs).flatMap(([name, entry]) => {
    const output = describeBlurUtility(name, entry);
    if (!output) return [];
    const stop = name.split('-').at(-1);
    const rem = tokensDocs[`--dt-blur-${stop}`]?.['base-light']?.value;
    return [{ name, output, rem }];
  }).sort((a, b) => compareBlurUtilityGroups(a.name, b.name));
</script>

<style scoped>
.backdrop-blur-surface {
  background-color: var(--dt-color-surface-overlay);
}

@supports (backdrop-filter: blur(0)) and (background-color: color-mix(in oklch, white 85%, transparent)) {
  .backdrop-blur-surface {
    background-color: color-mix(in oklch, var(--dt-color-surface-overlay) 85%, transparent);
  }
}

[data-dt-contrast="high"] .backdrop-blur-surface {
  background-color: var(--dt-color-surface-overlay);
}

@media (prefers-reduced-transparency: reduce), (prefers-contrast: more), (forced-colors: active) {
  .backdrop-blur-surface {
    background-color: var(--dt-color-surface-overlay);
  }
}
</style>
