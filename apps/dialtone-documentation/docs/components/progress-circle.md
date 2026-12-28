---
title: Progress circle
description: Circular indicator for upload or processing progress.
keywords: ["loader", "loading", "spinner", "upload", "processing", "circular progress", "progress ring", "indeterminate progress", "DtProgressCircle", "dt-progress-circle"]
status: ready
thumb: true
storybook: https://dialtone.dialpad.com/vue/?path=/story/components-progress-circle--default
combinator: DtProgressCircle
---

## Usage

Use a progress circle to show how far along an operation is in a small fixed space. Set `value` when the operation reports how far along it is. Set `indeterminate` while it runs without one.

DtProgressCircle has no slots and no room for text inside it. Show a label or value beside it. See [Value readout](#value-readout).

<dialtone-usage>
<template #do>

- Set `value` whenever the operation reports how far along it is.
- Start `indeterminate`, then set `value` on the same circle when the first value arrives.
- Name the operation with `aria-labelledby` or `aria-label`, like "Uploading photo".
- Pair `critical`, `warning` and `positive` with text or an icon that says the same thing.

</template>
<template #dont>

- Don't fake progress with a timer that creeps toward 100. Use `indeterminate` until real values arrive.
- Don't leave an indeterminate circle moving beside content people are using for more than about 5 seconds.
- Don't put text inside the circle. Show a value beside it.
- Don't use it for loading that will never report a value. Use [DtLoader](/components/loader.html).

</template>
</dialtone-usage>

### Choosing a progress indicator

| | [DtProgressBar](/components/progress-bar.html) | DtProgressCircle | [DtLoader](/components/loader.html) |
| --- | --- | --- | --- |
| Shows | One operation's progress, as a value or indeterminate | The same, in a small fixed space | That something is loading, with no value |
| Size | Fills its container's width | 12px to 48px | 12px to 48px; takes the text color |
| Switches to a value | Yes, in place | Yes, in place | No |
| Role | `progressbar` | `progressbar` | `img`, named "loading" |
| Typical place | Upload row, import dialog, page region | Attachment thumbnail, file list row | Button, small component, overlay |

**Use an indeterminate DtProgressCircle or DtProgressBar when:**

- The operation will report progress, and you're waiting for the first value.
- The indicator stands for one operation, like one file upload.

**Use [DtLoader](/components/loader.html) when:**

- The wait has no measurable progress, like fetching data, saving a form or waiting for a reply.
- The indicator sits inside a button or inline with text. DtButton's `loading` prop shows one for you.

**Don't:**

- Use an indeterminate DtProgressCircle or DtProgressBar for a wait that will never report a value. Screen readers announce it as a progress bar that never moves.
- Swap a DtLoader for a DtProgressCircle when the first value arrives. Turn off `indeterminate` and set `value` on the same component instead, so it doesn't jump or remount.

Use a progress circle in a small fixed space, like over a thumbnail or beside a file name in a dense list. Use a [progress bar](/components/progress-bar.html) when the indicator can span its container, like an upload row, a card or a dialog. Don't show both for the same operation.

## Demo

```vue demo-only
<dt-stack gap="300" align="center">
  <dt-progress-circle size="800" :value="demoProgress" :indeterminate="demoIndeterminate" aria-label="Uploading photo" />
  <dt-stack direction="row" gap="100" align="center">
    <dt-button :size="200" kind="muted" importance="outlined" :disabled="demoIndeterminate || atMin" @click="setProgress(0)">0%</dt-button>
    <dt-button :size="200" kind="muted" importance="outlined" :disabled="demoIndeterminate || atMin" @click="setProgress(demoProgress - 10)">-10</dt-button>
    <dt-button :size="200" kind="muted" importance="outlined" :disabled="demoIndeterminate || atMax" @click="setProgress(demoProgress + 10)">+10</dt-button>
    <dt-button :size="200" kind="muted" importance="outlined" :disabled="demoIndeterminate || atMax" @click="setProgress(100)">100%</dt-button>
    <dt-toggle v-model="demoIndeterminate" size="200">Indeterminate</dt-toggle>
  </dt-stack>
</dt-stack>
```

## Variants

### Value

`value` takes a number from 0 to 100. Values outside that range log a warning in development and are clamped.

```vue demo
<!-- @wrapper -->
<dt-stack direction="row" gap="200" align="center">
  <dt-progress-circle :value="0" aria-label="Uploading photo" />
  <dt-progress-circle :value="25" aria-label="Uploading photo" />
  <dt-progress-circle :value="50" aria-label="Uploading photo" />
  <dt-progress-circle :value="75" aria-label="Uploading photo" />
  <dt-progress-circle :value="100" aria-label="Uploading photo" />
</dt-stack>
```

> [!WARNING] Deprecated
> The `progress` prop has been deprecated in favor of `value`. When both are set, `value` wins.

### Indeterminate

Set `indeterminate` while an operation runs but can't report a value yet. A quarter arc spins around the track for as long as the circle is shown, and `aria-valuenow` is left out. When a value arrives, set `value` and turn `indeterminate` off.

```vue demo
<!-- @wrapper -->
<dt-stack direction="row" gap="300" align="center">
  <dt-progress-circle size="300" indeterminate aria-label="Uploading photo" />
  <dt-progress-circle size="500" indeterminate aria-label="Uploading photo" />
  <dt-progress-circle size="800" indeterminate aria-label="Uploading photo" />
</dt-stack>
```

### Kind

The `kind` prop sets the color of the fill. Use `default` unless the circle needs to carry meaning.

- `default`: Most progress, like an upload or an import.
- `positive`: The operation finished. Set it when the value reaches 100.
- `warning`: The operation is still running but needs attention, like a slow connection or a retry.
- `critical`: The operation failed, like an upload that errored.
- `info`: Progress that sits beside the main task, like a background sync.
- `brand`: Progress that's the focus of a Dialpad-branded moment, like setup or onboarding.
- `ai`: Work an AI feature is doing, like generating a summary or transcribing a call.

```vue demo
<!-- @wrapper -->
<dt-stack direction="row" gap="200" align="center">
  <dt-progress-circle :value="66" aria-label="Uploading photo" />
  <dt-progress-circle kind="brand" :value="66" aria-label="Uploading photo" />
  <dt-progress-circle kind="critical" :value="66" aria-label="Uploading photo" />
  <dt-progress-circle kind="positive" :value="66" aria-label="Uploading photo" />
  <dt-progress-circle kind="warning" :value="66" aria-label="Uploading photo" />
  <dt-progress-circle kind="info" :value="66" aria-label="Uploading photo" />
  <dt-progress-circle kind="ai" :value="66" aria-label="Uploading photo" />
</dt-stack>
```

### Size

`size` sets the diameter on the Dialtone icon scale: 12px (`100`) to 48px (`800`).

```vue demo
<!-- @wrapper -->
<dt-stack direction="row" gap="200" align="center">
  <dt-progress-circle size="100" :value="66" aria-label="Uploading photo" />
  <dt-progress-circle size="200" :value="66" aria-label="Uploading photo" />
  <dt-progress-circle size="300" :value="66" aria-label="Uploading photo" />
  <dt-progress-circle size="400" :value="66" aria-label="Uploading photo" />
  <dt-progress-circle size="500" :value="66" aria-label="Uploading photo" />
  <dt-progress-circle size="600" :value="66" aria-label="Uploading photo" />
  <dt-progress-circle size="700" :value="66" aria-label="Uploading photo" />
  <dt-progress-circle size="800" :value="66" aria-label="Uploading photo" />
</dt-stack>
```

## Examples

### Value readout

DtProgressCircle doesn't show its value. Render the readout beside it from the same number you pass to `value`.

Beside a file name. The name labels the circle, and the value sits at the end of the row.

<!-- @example {"key":"beside-file-name"} -->

```vue demo
<dt-box inline-size="500">
  <dt-stack gap="25">
    <dt-stack direction="row" gap="100" align="baseline">
      <dt-icon name="check" size="200" class="d-as-center d-fc-positive" />
      <dt-text variant="body-md" class="d-fl1">team-photo.jpg</dt-text>
      <dt-text tone="tertiary" variant="code-xs" numeric>100%</dt-text>
    </dt-stack>
    <dt-stack direction="row" gap="100" align="baseline">
      <dt-progress-circle size="200" :value="75" aria-labelledby="upload-floorplan-label" class="d-as-center" />
      <dt-text id="upload-floorplan-label" variant="body-md" class="d-fl1">office-floorplan.png</dt-text>
      <dt-text tone="tertiary" variant="code-xs" numeric>75%</dt-text>
    </dt-stack>
    <dt-stack direction="row" gap="100" align="baseline">
      <dt-progress-circle size="200" :value="40" aria-labelledby="upload-roadmap-label" class="d-as-center" />
      <dt-text id="upload-roadmap-label" variant="body-md" class="d-fl1">q3-roadmap.pdf</dt-text>
      <dt-text tone="tertiary" variant="code-xs" numeric>40%</dt-text>
    </dt-stack>
    <dt-stack direction="row" gap="100" align="baseline">
      <dt-progress-circle size="200" indeterminate aria-labelledby="upload-greeting-label" class="d-as-center" />
      <dt-text id="upload-greeting-label" variant="body-md" class="d-fl1">voicemail-greeting.mp3</dt-text>
    </dt-stack>
  </dt-stack>
</dt-box>
```

A count. `aria-valuetext` replaces the announced percentage with the same words people see.

<!-- @example {"key":"count"} -->

```vue demo
<dt-stack direction="row" gap="100" align="center">
  <dt-progress-circle :value="30" aria-labelledby="files-count-label" aria-valuetext="3 of 10 files" />
  <dt-text id="files-count-label">Uploading files</dt-text>
  <dt-text tone="tertiary" numeric>3 of 10 files</dt-text>
</dt-stack>
```

When more than one instance renders, give each label a unique `id`, for example from Vue's `useId()`.

### Over an image

Put the circle on a `surface="primary"` disc so it separates from the photo, and place it with `inset-block-start` and `inset-inline-end` so it moves to the top left in right-to-left layouts. The circle's name already identifies the file, so the image has `alt=""`.

<!-- @example {"exclude":{"reason":"Uses a documentation-site image that standalone examples don't ship.","owner":"Dialtone documentation maintainers"}} -->

```vue demo
<dt-box position="relative" inline-size="75" block-size="75">
  <img src="/assets/images/migration-visual/sample-person.png" alt="" class="d-size-100p d-d-block d-bar-300" />
  <dt-box
    position="absolute"
    inset-block-start="n100"
    inset-inline-end="n100"
    surface="primary"
    border-radius="circle"
    padding="25"
  >
    <dt-progress-circle size="200" indeterminate aria-label="Uploading headshot.png" />
  </dt-box>
</dt-box>
```

### Indeterminate, then determinate

Start indeterminate until the first progress event arrives, then set `value` on the same circle. At 100%, replace the circle with a check icon at the same size, so the row doesn't shift. A polite status region outside the circle announces the result, because the circle won't.

This example uses this Vue setup:

```js
import { computed, ref } from 'vue';

const uploaded = ref(null); // null until the first progress event
const uploadDone = computed(() => uploaded.value === 100);

// In your upload's progress handler: uploaded.value = Math.floor(event.loaded / event.total * 100);
```

```vue demo
<dt-stack gap="200" align="center">
  <dt-stack gap="100">
    <dt-stack direction="row" gap="100" align="baseline">
      <dt-progress-circle
        v-if="!uploadDone"
        size="200"
        :indeterminate="uploaded === null"
        :value="uploaded ?? 0"
        aria-labelledby="video-upload-label"
        class="d-as-center"
      />
      <dt-icon v-else name="check" size="200" class="d-as-center d-fc-positive" />
      <dt-text id="video-upload-label" variant="body-md">launch-video.mp4</dt-text>
    </dt-stack>
    <div role="status" class="d-vi-visible-sr">{{ uploadDone ? 'Upload complete' : '' }}</div>
  </dt-stack>
  <dt-button size="100" kind="muted" importance="outlined" @click="startUpload">Restart demo</dt-button>
</dt-stack>
<!-- @code -->
<dt-stack gap="100">
  <dt-stack direction="row" gap="100" align="baseline">
    <dt-progress-circle
      v-if="!uploadDone"
      size="200"
      :indeterminate="uploaded === null"
      :value="uploaded ?? 0"
      aria-labelledby="video-upload-label"
      class="d-as-center"
    />
    <dt-icon v-else name="check" size="200" class="d-as-center d-fc-positive" />
    <dt-text id="video-upload-label" variant="body-md">launch-video.mp4</dt-text>
  </dt-stack>
  <div role="status" class="d-vi-visible-sr">{{ uploadDone ? 'Upload complete' : '' }}</div>
</dt-stack>
```

## Accessibility

- DtProgressCircle renders `role="progressbar"` with `aria-valuemin="0"`, `aria-valuemax="100"` and `aria-valuenow` set to `value`.
- Give every circle a name with `aria-label` or `aria-labelledby`. When both are set, `aria-labelledby` wins. Name the operation, like "Uploading photo", not the value: screen readers announce the value on their own. In development, the console logs a message when neither is set.
- For a value that isn't a percentage, pass `aria-valuetext` with the same words as the visible readout.
- While `indeterminate`, `aria-valuenow` is left out.
- The circle has `tabindex="-1"`, so it isn't in the tab order but can receive focus from script.
- It isn't a live region. Announce the outcome in a polite `role="status"` region, and use `aria-busy` on a loading region, as on [DtProgressBar](/components/progress-bar.html#accessibility).
- With reduced motion, the fill stops animating between values, and the indeterminate arc stops spinning. It stays centered on 12 o'clock and pulses.
- In forced colors mode, the track uses `GrayText` and the fill uses `Highlight`.
- An indeterminate circle moves on its own for as long as it's shown. Beside content people are using, keep it under about 5 seconds ([WCAG 2.2.2](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html)).
- Pair `critical`, `warning` and `positive` with text or an icon ([WCAG 1.4.1](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html)).

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';

const demoProgress = ref(25);
const demoIndeterminate = ref(false);
const atMin = computed(() => demoProgress.value <= 0);
const atMax = computed(() => demoProgress.value >= 100);
const setProgress = (v) => { demoProgress.value = Math.max(0, Math.min(100, v)); };

const uploaded = ref(null);
const uploadDone = computed(() => uploaded.value === 100);
let uploadTimer;
function tickUpload () {
  uploaded.value = (uploaded.value ?? 0) + 10;
  if (uploaded.value < 100) uploadTimer = setTimeout(tickUpload, 400);
}
function startUpload () {
  clearTimeout(uploadTimer);
  uploaded.value = null;
  uploadTimer = setTimeout(tickUpload, 4000);
}
onMounted(startUpload);
onBeforeUnmount(() => clearTimeout(uploadTimer));
</script>

## Vue API

<component-vue-api component-name="progressCircle" />

## Classes

<component-class-table component-name="progress-circle" />
