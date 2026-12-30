---
title: Object fit
description: Utilities for controlling how an image or video is resized to fit its box.
keywords: ["image", "video", "contain", "cover", "crop", "aspect ratio"]
---

## Examples

Each image is 1024 by 681 pixels, shown in a square box. `.d-obf-contain` shows the whole image and leaves space around it. `.d-obf-cover` fills the box and crops the sides. `.d-obf-fill` stretches the image to the box, which is also the browser default for images. `.d-obf-none` keeps the original size and crops to the center. `.d-obf-scale-down` uses the smaller result of `none` and `contain`.

Put the class on the `img` or `video` itself, and give that element a width and height. `contain`, `cover` and `fill` only look different when the box and the image have different proportions.

To reset object fit, remove the class. An `img` defaults to `fill` and a `video` to `contain`.

```vue demo
<!-- @wrapper -->
<dt-stack direction="row" gap="200" justify="center" wrap class="d-w100p">
  <dt-stack gap="100" align="center">
    <img src="/assets/images/puffin.jpg" alt="Puffin, with object-fit contain" class="d-obf-contain d-size-300 d-bar-300 d-bgc-moderate">
    <code>.d-obf-contain</code>
  </dt-stack>
  <dt-stack gap="100" align="center">
    <img src="/assets/images/puffin.jpg" alt="Puffin, with object-fit cover" class="d-obf-cover d-size-300 d-bar-300 d-bgc-moderate">
    <code>.d-obf-cover</code>
  </dt-stack>
  <dt-stack gap="100" align="center">
    <img src="/assets/images/puffin.jpg" alt="Puffin, with object-fit fill" class="d-obf-fill d-size-300 d-bar-300 d-bgc-moderate">
    <code>.d-obf-fill</code>
  </dt-stack>
  <dt-stack gap="100" align="center">
    <img src="/assets/images/puffin.jpg" alt="Puffin, with object-fit none" class="d-obf-none d-size-300 d-bar-300 d-bgc-moderate">
    <code>.d-obf-none</code>
  </dt-stack>
  <dt-stack gap="100" align="center">
    <img src="/assets/images/puffin.jpg" alt="Puffin, with object-fit scale-down" class="d-obf-scale-down d-size-300 d-bar-300 d-bgc-moderate">
    <code>.d-obf-scale-down</code>
  </dt-stack>
</dt-stack>
```

## Classes

<utility-class-table>
  <template #content>
    <tbody>
      <tr>
        <th scope="row" class="d-code--sm d-docsite-code">.d-obf-contain</th>
        <td class="d-code--sm">object-fit: contain !important;</td>
      </tr>
      <tr>
        <th scope="row" class="d-code--sm d-docsite-code">.d-obf-cover</th>
        <td class="d-code--sm">object-fit: cover !important;</td>
      </tr>
      <tr>
        <th scope="row" class="d-code--sm d-docsite-code">.d-obf-fill</th>
        <td class="d-code--sm">object-fit: fill !important;</td>
      </tr>
      <tr>
        <th scope="row" class="d-code--sm d-docsite-code">.d-obf-none</th>
        <td class="d-code--sm">object-fit: none !important;</td>
      </tr>
      <tr>
        <th scope="row" class="d-code--sm d-docsite-code">.d-obf-scale-down</th>
        <td class="d-code--sm">object-fit: scale-down !important;</td>
      </tr>
    </tbody>
  </template>
</utility-class-table>
