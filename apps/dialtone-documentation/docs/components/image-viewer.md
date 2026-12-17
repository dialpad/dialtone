---
title: Image viewer
description: Full-screen preview for browsing image attachments.
status: ready
thumb: true
storybook: https://dialtone.dialpad.com/vue/?path=/story/components-image-viewer--default
keywords: ["lightbox", "image modal", "photo viewer", "d-image-viewer", "DtImageViewer", "dt-image-viewer", "gallery", "carousel"]
combinator: DtImageViewer
---

The open viewer traps focus, which needs `app.use(DtFocustrapDirective)` once in your app. Without it, Tab leaves the viewer, and in development the console says so.

## Examples

### JPG image

```vue demo
<dt-image-viewer
  :image-src="$withBase('/assets/images/test.jpg')"
  image-alt="Image Alt Text"
  image-button-class="d-wmn-100 d-hmn-100 d-wmx-500 d-hmx-500"
  aria-label="Click to open image"
/>
```

### GIF image

```vue demo
<dt-image-viewer
  :image-src="$withBase('/assets/images/fry.gif')"
  image-alt="Image Alt Text"
  image-button-class="d-wmn-100 d-hmn-100 d-wmx-500 d-hmx-500"
  aria-label="Click to open image"
/>
```

## Vue API

<component-vue-api component-name="imageviewer" />
