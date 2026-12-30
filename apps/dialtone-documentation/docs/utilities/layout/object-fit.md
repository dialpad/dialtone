---
title: Object fit
description: Utilities for controlling how an image or video is resized to fit its box.
keywords: ["image", "video", "contain", "cover", "crop", "aspect ratio"]
---

## Examples

Each image is 1024 by 681 pixels, shown in a square box. `.d-obj-fit-contain` shows the whole image and leaves space around it. `.d-obj-fit-cover` fills the box and crops the sides. `.d-obj-fit-fill` stretches the image to the box, which is also the browser default, so `.d-obj-fit-unset` looks the same. `.d-obj-fit-none` keeps the original size and crops to the center. `.d-obj-fit-scale-down` uses the smaller result of `none` and `contain`.

Put the class on the `img` or `video` itself, and give that element a width and height. Without both, these classes have no visible effect.

```vue demo
<!-- @wrapper -->
<dt-stack direction="row" gap="200" justify="center" wrap class="d-w100p">
  <dt-stack gap="100" align="center">
    <img src="/assets/images/puffin.jpg" alt="Puffin, with object-fit contain" class="d-obj-fit-contain d-size-300 d-bar-300 d-bgc-moderate">
    <code>.d-obj-fit-contain</code>
  </dt-stack>
  <dt-stack gap="100" align="center">
    <img src="/assets/images/puffin.jpg" alt="Puffin, with object-fit cover" class="d-obj-fit-cover d-size-300 d-bar-300 d-bgc-moderate">
    <code>.d-obj-fit-cover</code>
  </dt-stack>
  <dt-stack gap="100" align="center">
    <img src="/assets/images/puffin.jpg" alt="Puffin, with object-fit fill" class="d-obj-fit-fill d-size-300 d-bar-300 d-bgc-moderate">
    <code>.d-obj-fit-fill</code>
  </dt-stack>
  <dt-stack gap="100" align="center">
    <img src="/assets/images/puffin.jpg" alt="Puffin, with object-fit none" class="d-obj-fit-none d-size-300 d-bar-300 d-bgc-moderate">
    <code>.d-obj-fit-none</code>
  </dt-stack>
  <dt-stack gap="100" align="center">
    <img src="/assets/images/puffin.jpg" alt="Puffin, with object-fit scale-down" class="d-obj-fit-scale-down d-size-300 d-bar-300 d-bgc-moderate">
    <code>.d-obj-fit-scale-down</code>
  </dt-stack>
  <dt-stack gap="100" align="center">
    <img src="/assets/images/puffin.jpg" alt="Puffin, with object-fit unset" class="d-obj-fit-unset d-size-300 d-bar-300 d-bgc-moderate">
    <code>.d-obj-fit-unset</code>
  </dt-stack>
</dt-stack>
```

## Classes

<utility-class-table>
  <template #content>
    <tbody>
      <tr>
        <th scope="row" class="d-code--sm d-docsite-code">.d-obj-fit-contain</th>
        <td class="d-code--sm">object-fit: contain !important;</td>
      </tr>
      <tr>
        <th scope="row" class="d-code--sm d-docsite-code">.d-obj-fit-cover</th>
        <td class="d-code--sm">object-fit: cover !important;</td>
      </tr>
      <tr>
        <th scope="row" class="d-code--sm d-docsite-code">.d-obj-fit-fill</th>
        <td class="d-code--sm">object-fit: fill !important;</td>
      </tr>
      <tr>
        <th scope="row" class="d-code--sm d-docsite-code">.d-obj-fit-none</th>
        <td class="d-code--sm">object-fit: none !important;</td>
      </tr>
      <tr>
        <th scope="row" class="d-code--sm d-docsite-code">.d-obj-fit-scale-down</th>
        <td class="d-code--sm">object-fit: scale-down !important;</td>
      </tr>
      <tr>
        <th scope="row" class="d-code--sm d-docsite-code">.d-obj-fit-unset</th>
        <td class="d-code--sm">object-fit: unset !important;</td>
      </tr>
    </tbody>
  </template>
</utility-class-table>
