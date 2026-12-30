---
title: Object fit
description: Utilities for controlling how an image or video is resized to fit its box.
keywords: ["image", "video", "contain", "cover", "crop", "aspect ratio"]
---

## Examples

Each image is 1024 by 681 pixels, shown in a square box. `.d-of-contain` shows the whole image and leaves space around it. `.d-of-cover` fills the box and crops the sides. `.d-of-fill` stretches the image to the box, which is also the browser default. `.d-of-none` keeps the original size and crops to the center. `.d-of-scale-down` uses the smaller result of `none` and `contain`.

Put the class on the `img` or `video` itself, and give that element a width and height. `contain`, `cover` and `fill` only look different when the box and the image have different proportions.

To reset object fit, replace the current class with `.d-of-fill`. `.d-of-unset` resets [overflow](/utilities/layout/overflow.md), not object fit.

```vue demo
<!-- @wrapper -->
<dt-stack direction="row" gap="200" justify="center" wrap class="d-w100p">
  <dt-stack gap="100" align="center">
    <img src="/assets/images/puffin.jpg" alt="Puffin, with object-fit contain" class="d-of-contain d-size-300 d-bar-300 d-bgc-moderate">
    <code>.d-of-contain</code>
  </dt-stack>
  <dt-stack gap="100" align="center">
    <img src="/assets/images/puffin.jpg" alt="Puffin, with object-fit cover" class="d-of-cover d-size-300 d-bar-300 d-bgc-moderate">
    <code>.d-of-cover</code>
  </dt-stack>
  <dt-stack gap="100" align="center">
    <img src="/assets/images/puffin.jpg" alt="Puffin, with object-fit fill" class="d-of-fill d-size-300 d-bar-300 d-bgc-moderate">
    <code>.d-of-fill</code>
  </dt-stack>
  <dt-stack gap="100" align="center">
    <img src="/assets/images/puffin.jpg" alt="Puffin, with object-fit none" class="d-of-none d-size-300 d-bar-300 d-bgc-moderate">
    <code>.d-of-none</code>
  </dt-stack>
  <dt-stack gap="100" align="center">
    <img src="/assets/images/puffin.jpg" alt="Puffin, with object-fit scale-down" class="d-of-scale-down d-size-300 d-bar-300 d-bgc-moderate">
    <code>.d-of-scale-down</code>
  </dt-stack>
</dt-stack>
```

## Classes

<utility-class-table>
  <template #content>
    <tbody>
      <tr>
        <th scope="row" class="d-code--sm d-docsite-code">.d-of-contain</th>
        <td class="d-code--sm">object-fit: contain !important;</td>
      </tr>
      <tr>
        <th scope="row" class="d-code--sm d-docsite-code">.d-of-cover</th>
        <td class="d-code--sm">object-fit: cover !important;</td>
      </tr>
      <tr>
        <th scope="row" class="d-code--sm d-docsite-code">.d-of-fill</th>
        <td class="d-code--sm">object-fit: fill !important;</td>
      </tr>
      <tr>
        <th scope="row" class="d-code--sm d-docsite-code">.d-of-none</th>
        <td class="d-code--sm">object-fit: none !important;</td>
      </tr>
      <tr>
        <th scope="row" class="d-code--sm d-docsite-code">.d-of-scale-down</th>
        <td class="d-code--sm">object-fit: scale-down !important;</td>
      </tr>
    </tbody>
  </template>
</utility-class-table>
