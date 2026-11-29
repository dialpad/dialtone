---
title: Progress Bar
description: Horizontal indicator for upload or processing progress.
keywords: ["linear progress", "loading bar", "upload progress", "indeterminate progress", "d-progress-bar", "DtProgressBar", "dt-progress-bar"]
status: new
thumb: true
storybook: https://dialtone.dialpad.com/vue/?path=/story/components-progress-bar--default
combinator: DtProgressBar
---

## Usage

Use a progress bar to show how far along an operation is, like a file upload, an import or a transcription. Set `progress` when the operation reports a value. Set `indeterminate` while it runs without one, and switch to `progress` as soon as a value arrives.

DtProgressBar draws only the track and the fill. It has no slots: put a label or value beside it and connect them with `aria-labelledby`. See [Value readout](#value-readout).

<dialtone-usage>
<template #do>

- Set `progress` whenever the operation reports how far along it is.
- Start `indeterminate` until the first value arrives, then switch the same bar to `progress`.
- Name the operation with `aria-labelledby` or `aria-label`, like "Uploading recording.mp3".
- Pair `critical`, `warning` and `positive` with text that says the same thing.

</template>
<template #dont>

- Don't fake progress with a timer that creeps toward 100. Use `indeterminate` until real values arrive.
- Don't leave an indeterminate bar moving beside content people are using for more than about 5 seconds.
- Don't use it for a value that isn't a task's progress, like storage used or a rating.
- Don't add inline margins. Space it with the parent's `gap` or padding.

</template>
</dialtone-usage>

### Choosing a progress indicator

| | Progress bar | [Progress circle](/components/progress-circle.html) | [Loader](/components/loader.html) |
| --- | --- | --- | --- |
| Shows | One operation's progress, as a value or indeterminate | The same, in a small fixed space | That something is loading, with no value |
| Size | Fills its container's width | 12px to 48px | 12px to 48px; takes the text color |
| Switches to a value | Yes, in place | Yes, in place | No |
| Role | `progressbar` | `progressbar` | `img`, named "loading" |
| Typical place | Upload row, import dialog, page region | Attachment thumbnail, file list row | Button, small component, overlay |

**Use an indeterminate progress bar or circle when:**

- The operation will report progress, and you're waiting for the first value.
- The indicator stands for one operation, like one file upload.

**Use [Loader](/components/loader.html) when:**

- The wait has no measurable progress, like fetching data, saving a form or waiting for a reply.
- The indicator sits inside a button or inline with text. DtButton's `loading` prop shows one for you.

**Don't:**

- Use an indeterminate progress bar or circle for a wait that will never report a value. Screen readers announce it as a progress bar that never moves.
- Swap a Loader for a progress bar when the first value arrives. Switch one component from `indeterminate` to `progress` instead, so it doesn't jump or remount.

Use a progress bar when the indicator can span its container, like an upload row, a card or a dialog. Use a [progress circle](/components/progress-circle.html) in a small fixed space, like over a thumbnail or beside a file name in a dense list. Don't show both for the same operation.

## Demo

```vue demo-only
<dt-stack gap="300" class="d-w100p">
  <dt-progress-bar :progress="demoProgress" :indeterminate="demoIndeterminate" aria-label="Upload progress" />
  <dt-stack direction="row" gap="100" align="center">
    <dt-button :size="200" kind="muted" importance="outlined" :disabled="demoIndeterminate || atMin" @click="setProgress(0)">0%</dt-button>
    <dt-button :size="200" kind="muted" importance="outlined" :disabled="demoIndeterminate || atMin" @click="setProgress(demoProgress - 10)">-10</dt-button>
    <dt-button :size="200" kind="muted" importance="outlined" :disabled="demoIndeterminate || atMax" @click="setProgress(demoProgress + 10)">+10</dt-button>
    <dt-button :size="200" kind="muted" importance="outlined" :disabled="demoIndeterminate || atMax" @click="setProgress(100)">100%</dt-button>
    <dt-toggle v-model="demoIndeterminate" class="d-mis-200">Indeterminate</dt-toggle>
  </dt-stack>
</dt-stack>
```

## Variants

### Progress

`progress` takes a number from 0 to 100.

```vue demo
<!-- @wrapper -->
<dt-stack gap="300" class="d-w100p">
  <dt-progress-bar :progress="0" aria-label="Upload progress" />
  <dt-progress-bar :progress="25" aria-label="Upload progress" />
  <dt-progress-bar :progress="50" aria-label="Upload progress" />
  <dt-progress-bar :progress="75" aria-label="Upload progress" />
  <dt-progress-bar :progress="100" aria-label="Upload progress" />
</dt-stack>
```

### Indeterminate

Set `indeterminate` while an operation runs but can't report a value yet. A segment sweeps across the track for as long as the bar is shown, and `aria-valuenow` is left out. When a value arrives, set `progress` and turn `indeterminate` off: the bar shrinks from the segment to the value in place. See [Indeterminate, then determinate](#indeterminate-then-determinate).

```vue demo
<!-- @wrapper -->
<dt-stack class="d-w100p">
  <dt-progress-bar indeterminate aria-label="Importing contacts" />
</dt-stack>
```

### Sizes

`size` sets the bar's thickness: `200` (2px), `300` (4px, the default), `400` (8px) and `450` (12px). The minimum dot, the gap before 100% and the indeterminate segment all scale with it. These numbers don't line up with DtProgressCircle's sizes, which set a diameter on the icon scale.

Use the default unless the layout needs a lighter or heavier bar. Set the thickness with `size`, not with CSS.

```vue demo
<dt-stack gap="300" class="d-w100p">
  <dt-stack direction="row" gap="300" align="center">
    <dt-text variant="code-sm" class="d-wmn-100">200</dt-text>
    <dt-progress-bar size="200" :progress="40" aria-label="Upload progress" />
  </dt-stack>
  <dt-stack direction="row" gap="300" align="center">
    <dt-text variant="code-sm" class="d-wmn-100">300</dt-text>
    <dt-progress-bar size="300" :progress="40" aria-label="Upload progress" />
  </dt-stack>
  <dt-stack direction="row" gap="300" align="center">
    <dt-text variant="code-sm" class="d-wmn-100">400</dt-text>
    <dt-progress-bar size="400" :progress="40" aria-label="Upload progress" />
  </dt-stack>
  <dt-stack direction="row" gap="300" align="center">
    <dt-text variant="code-sm" class="d-wmn-100">450</dt-text>
    <dt-progress-bar size="450" :progress="40" aria-label="Upload progress" />
  </dt-stack>
</dt-stack>
<!-- @code -->
<dt-progress-bar size="200" :progress="40" aria-label="Upload progress" />
<dt-progress-bar size="300" :progress="40" aria-label="Upload progress" />
<dt-progress-bar size="400" :progress="40" aria-label="Upload progress" />
<dt-progress-bar size="450" :progress="40" aria-label="Upload progress" />
```

### Kinds

`kind` sets the fill color. Every kind shares the same track. The `ai` gradient spans the whole track, so its last color only shows as the bar nears 100%.

Use `default` unless the bar needs to carry meaning, and `ai` for work an AI feature is doing. `critical`, `warning` and `positive` show status through color alone, so pair them with text or an icon that says the same thing.

```vue demo
<dt-stack gap="300" class="d-w100p">
  <dt-stack direction="row" gap="300" align="center">
    <dt-text variant="code-sm" class="d-wmn-100">default</dt-text>
    <dt-progress-bar :progress="66" aria-label="Upload progress" />
  </dt-stack>
  <dt-stack direction="row" gap="300" align="center">
    <dt-text variant="code-sm" class="d-wmn-100">brand</dt-text>
    <dt-progress-bar kind="brand" :progress="66" aria-label="Upload progress" />
  </dt-stack>
  <dt-stack direction="row" gap="300" align="center">
    <dt-text variant="code-sm" class="d-wmn-100">critical</dt-text>
    <dt-progress-bar kind="critical" :progress="66" aria-label="Upload progress" />
  </dt-stack>
  <dt-stack direction="row" gap="300" align="center">
    <dt-text variant="code-sm" class="d-wmn-100">positive</dt-text>
    <dt-progress-bar kind="positive" :progress="66" aria-label="Upload progress" />
  </dt-stack>
  <dt-stack direction="row" gap="300" align="center">
    <dt-text variant="code-sm" class="d-wmn-100">warning</dt-text>
    <dt-progress-bar kind="warning" :progress="66" aria-label="Upload progress" />
  </dt-stack>
  <dt-stack direction="row" gap="300" align="center">
    <dt-text variant="code-sm" class="d-wmn-100">info</dt-text>
    <dt-progress-bar kind="info" :progress="66" aria-label="Upload progress" />
  </dt-stack>
  <dt-stack direction="row" gap="300" align="center">
    <dt-text variant="code-sm" class="d-wmn-100">ai</dt-text>
    <dt-progress-bar kind="ai" :progress="66" aria-label="Upload progress" />
  </dt-stack>
</dt-stack>
<!-- @code -->
<dt-progress-bar :progress="66" aria-label="Upload progress" />
<dt-progress-bar kind="brand" :progress="66" aria-label="Upload progress" />
<dt-progress-bar kind="critical" :progress="66" aria-label="Upload progress" />
<dt-progress-bar kind="positive" :progress="66" aria-label="Upload progress" />
<dt-progress-bar kind="warning" :progress="66" aria-label="Upload progress" />
<dt-progress-bar kind="info" :progress="66" aria-label="Upload progress" />
<dt-progress-bar kind="ai" :progress="66" aria-label="Upload progress" />
```

## Behavior

### Small and nearly complete values

Any value above 0 shows at least a dot as wide as the bar is thick, so a small value never disappears. Any value below 100 leaves a dot of track at the end, so the bar only looks full at exactly 100. `aria-valuenow` still reports the real value.

Values outside 0–100 log a warning in development and are clamped.

```vue demo
<dt-stack gap="300" class="d-w100p">
  <dt-stack direction="row" gap="300" align="center">
    <dt-text variant="code-sm" class="d-wmn-100">1%</dt-text>
    <dt-progress-bar size="400" :progress="1" aria-label="Upload progress" />
  </dt-stack>
  <dt-stack direction="row" gap="300" align="center">
    <dt-text variant="code-sm" class="d-wmn-100">99%</dt-text>
    <dt-progress-bar size="400" :progress="99" aria-label="Upload progress" />
  </dt-stack>
  <dt-stack direction="row" gap="300" align="center">
    <dt-text variant="code-sm" class="d-wmn-100">100%</dt-text>
    <dt-progress-bar size="400" :progress="100" aria-label="Upload progress" />
  </dt-stack>
</dt-stack>
<!-- @code -->
<dt-progress-bar size="400" :progress="1" aria-label="Upload progress" />
<dt-progress-bar size="400" :progress="99" aria-label="Upload progress" />
<dt-progress-bar size="400" :progress="100" aria-label="Upload progress" />
```

### Width and spacing

DtProgressBar fills the inline size (aka width) of its container. Set the width on the parent. Space the bar with the parent's `gap` or padding, not with margins: a margin adds to its full width and makes it overflow.

### Right-to-left

In a right-to-left layout, the fill grows from the inline-start edge (aka right in RTL), and the indeterminate segment sweeps the other way.

```vue demo
<div dir="rtl" class="d-d-grid d-g-300 d-w100p">
  <dt-progress-bar :progress="40" aria-label="Upload progress" />
  <dt-progress-bar indeterminate aria-label="Importing contacts" />
</div>
```

## Examples

### Indeterminate, then determinate

Start indeterminate until the first progress event arrives, then switch over in place. A polite status region outside the bar announces the result, because the bar won't.

This example uses this Vue setup:

```js
import { computed, ref } from 'vue';

const uploaded = ref(null); // null until the first progress event
const uploadDone = computed(() => uploaded.value === 100);
```

```vue demo
<dt-stack gap="300" class="d-w100p">
  <dt-stack gap="200">
    <dt-text id="recording-upload-label" variant="label-md">Uploading recording.mp3</dt-text>
    <dt-progress-bar
      v-if="!uploadDone"
      :indeterminate="uploaded === null"
      :progress="uploaded ?? 0"
      aria-labelledby="recording-upload-label"
    />
    <dt-text v-else tone="positive">Upload complete</dt-text>
    <div role="status" class="d-vi-visible-sr">{{ uploadDone ? 'Upload complete' : '' }}</div>
  </dt-stack>
  <dt-stack direction="row">
    <dt-button size="100" kind="muted" importance="outlined" @click="startUpload">Restart</dt-button>
  </dt-stack>
</dt-stack>
<!-- @code -->
<dt-stack gap="200">
  <dt-text id="recording-upload-label" variant="label-md">Uploading recording.mp3</dt-text>
  <dt-progress-bar
    v-if="!uploadDone"
    :indeterminate="uploaded === null"
    :progress="uploaded ?? 0"
    aria-labelledby="recording-upload-label"
  />
  <dt-text v-else tone="positive">Upload complete</dt-text>
  <div role="status" class="d-vi-visible-sr">{{ uploadDone ? 'Upload complete' : '' }}</div>
</dt-stack>
```

### Value readout

DtProgressBar doesn't draw its value. Render the readout from the same value you pass to `progress`, so the two always agree.

The value beside the bar. The bar takes the room the value leaves.

<!-- @example {"key":"beside"} -->

```vue demo
<dt-stack direction="row" gap="300" align="center" class="d-w100p">
  <dt-progress-bar :progress="40" aria-label="Uploading recording.mp3" class="d-fl-grow1" />
  <dt-text numeric>40%</dt-text>
</dt-stack>
```

A label above, and the value at the end. The visible label names the bar through `aria-labelledby`.

<!-- @example {"key":"label-above"} -->

```vue demo
<dt-stack gap="100" class="d-w100p">
  <dt-stack direction="row" gap="200" justify="space-between">
    <dt-text id="report-upload-label">quarterly-report.pdf</dt-text>
    <dt-text tone="tertiary" numeric>40%</dt-text>
  </dt-stack>
  <dt-progress-bar :progress="40" aria-labelledby="report-upload-label" />
</dt-stack>
```

A readout that isn't a percentage. `aria-valuetext` replaces the announced percentage with the same words people see.

<!-- @example {"key":"non-percentage"} -->

```vue demo
<dt-stack gap="100" class="d-w100p">
  <dt-stack direction="row" gap="200" justify="space-between">
    <dt-text id="files-upload-label">Uploading files</dt-text>
    <dt-text tone="tertiary" numeric>3 of 10 files</dt-text>
  </dt-stack>
  <dt-progress-bar :progress="30" aria-labelledby="files-upload-label" aria-valuetext="3 of 10 files" />
</dt-stack>
```

When more than one instance renders, give each label a unique `id`, for example from Vue's `useId()`.

### Along a card's top edge

Set `:rounded="false"` when the bar runs edge to edge, like along the top of a card. The track, the fill and the indeterminate segment get square ends, and a small value shows as a small square instead of a dot. The card clips the bar to its own corners.

```vue demo
<dt-card class="d-of-hidden d-w100p" header-class="d-p0">
  <template #header>
    <dt-progress-bar :rounded="false" :progress="40" aria-labelledby="contacts-card-title" aria-valuetext="1,240 of 3,100 contacts" />
  </template>
  <template #content>
    <dt-stack gap="100">
      <dt-text id="contacts-card-title" variant="headline-sm">Importing contacts</dt-text>
      <dt-text tone="tertiary">1,240 of 3,100 contacts</dt-text>
    </dt-stack>
  </template>
</dt-card>
```

### Loading a region

When a bar stands for a whole region loading, set `aria-busy="true"` on the region and point the region's `aria-describedby` at the bar. When loading finishes, remove `aria-busy` and the bar.

```vue demo
<dt-stack gap="300" class="d-w100p" aria-busy="true" aria-describedby="contacts-import-progress">
  <dt-progress-bar id="contacts-import-progress" indeterminate aria-label="Importing contacts" />
  <dt-text tone="tertiary">Contacts appear here when the import finishes.</dt-text>
</dt-stack>
```

## Accessibility

- DtProgressBar renders `role="progressbar"` with `aria-valuemin="0"`, `aria-valuemax="100"` and `aria-valuenow` set to `progress`. The minimum dot and the end gap are visual only; `aria-valuenow` reports the real value.
- Give every bar a name. Use `aria-labelledby` when a visible label exists, and `aria-label` otherwise. Name the operation, like "Uploading recording.mp3", not the value: screen readers announce the value on their own. In development, the console logs a message when neither is set.
- For a value that isn't a percentage, pass `aria-valuetext` with the same words as the visible readout, like "3 of 10 files".
- While `indeterminate`, `aria-valuenow` is left out, so assistive technology reports the progress as unknown.
- The bar isn't focusable and isn't a live region, so screen readers don't announce value changes. Announce the outcome, like "Upload complete" or "Upload failed", in a polite `role="status"` region. Don't announce every value.
- When the bar describes a region that's loading, set `aria-busy="true"` on the region and point its `aria-describedby` at the bar. See [Loading a region](#loading-a-region).
- With reduced motion, the fill stops animating between values, and the indeterminate segment pulses in the middle of the track instead of sweeping, so it never reads as a value.
- In forced colors mode, the track gets a `GrayText` outline and the fill uses `Highlight`.
- An indeterminate bar moves on its own for as long as it's shown. Beside content people are using, keep it under about 5 seconds, or switch to `progress` or a text status ([WCAG 2.2.2](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html)).
- `critical`, `warning` and `positive` show status through color alone. Pair them with text or an icon ([WCAG 1.4.1](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html)).

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';

const demoProgress = ref(40);
const demoIndeterminate = ref(false);
const atMin = computed(() => demoProgress.value <= 0);
const atMax = computed(() => demoProgress.value >= 100);
const setProgress = (v) => { demoProgress.value = Math.max(0, Math.min(100, v)); };

const uploaded = ref(null);
const uploadDone = computed(() => uploaded.value === 100);
let uploadTimer;
function tickUpload () {
  uploaded.value = Math.min(100, (uploaded.value ?? 0) + 10);
  if (uploaded.value < 100) uploadTimer = setTimeout(tickUpload, 400);
}
function startUpload () {
  clearTimeout(uploadTimer);
  uploaded.value = null;
  uploadTimer = setTimeout(tickUpload, 2000);
}
onMounted(startUpload);
onBeforeUnmount(() => clearTimeout(uploadTimer));
</script>

## Vue API

<component-vue-api component-name="progressBar" />

## Classes

<component-class-table component-name="progress-bar" />
