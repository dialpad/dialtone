---
title: Meter
description: A level within a known range, like storage used or microphone volume.
keywords: ["level meter", "gauge", "strength meter", "password strength", "audio level", "storage usage", "capacity bar", "d-meter", "DtMeter", "dt-meter"]
status: ready
thumb: true
storybook: https://dialtone.dialpad.com/vue/?path=/story/components-meter--default
combinator: DtMeter
---

## Usage

A meter shows how high something is right now, within a range you already know. Think of a car's fuel gauge: it runs from empty to full, and the needle shows where you are. The level can go up, go down or stay put, and there's nothing to finish.

That's the difference from a [progress bar](progress-bar.md), which shows how much of a task is done. A progress bar moves toward an end and then the task is over. A meter only reports a level.

<dialtone-usage>
<template #do>

- Use a meter for a level: microphone volume, password strength, storage or seats used.
- Name what it measures, like "Storage used".
- Choose `kind` from what the level means in your app.
- Say what the color says in visible text too.

</template>
<template #dont>

- Don't use it for loading or for a task's progress. Use a [progress bar](progress-bar.md).
- Don't use it to let people set a value. Use a [slider](slider.md).
- Don't use color as the only signal.
- Don't use it for a number with no upper limit, like a count of unread messages.

</template>
</dialtone-usage>

### Meter or progress bar

| Ask | [DtMeter](meter.md) | [DtProgressBar](progress-bar.md) |
| --- | --- | --- |
| What does it answer? | "How much is there right now?" | "How far along is it?" |
| Can it go down? | Yes, all the time | Not usually |
| Does it end? | No | Yes, when the task finishes |
| Everyday examples | Fuel gauge, phone battery, microphone level, storage used | File upload, installing an update, importing contacts |
| Role | `meter` | `progressbar` |

If the sentence "it's 60% done" makes sense, use a progress bar. If you mean "it's 60% full" or "it's at 6 out of 9", use a meter.

## Demo

```vue demo-only
<!-- @wrapper -->
<dt-box inline-size="100p">
  <dt-stack gap="300" align="center">
    <dt-meter :value="demoLevel" :segments="12" size="400" aria-label="Microphone level" />
    <dt-stack direction="row" gap="100" align="center">
      <dt-button :size="200" kind="muted" importance="outlined" :disabled="demoLevel <= 0" @click="setLevel(demoLevel - 10)">Quieter</dt-button>
      <dt-button :size="200" kind="muted" importance="outlined" :disabled="demoLevel >= 100" @click="setLevel(demoLevel + 10)">Louder</dt-button>
    </dt-stack>
  </dt-stack>
</dt-box>
```

## Variants

### Solid or segmented

Leave `segments` out for one solid bar. Use it when small changes matter or the range is large, like storage used.

Set `segments` to draw separate pieces. Use it when a rough reading is enough, like a signal you glance at, or when the range has a few steps, like a 4-step password score. Keep the count low enough that each piece is still easy to see at the width you have.

```vue demo
<!-- @wrapper -->
<dt-box inline-size="100p">
  <dt-stack gap="300">
    <dt-meter :value="62" size="300" aria-label="Storage used" />
    <dt-meter :value="6" :max="9" :segments="9" size="300" aria-label="Microphone level" />
  </dt-stack>
</dt-box>
```

### Range

`min` and `max` set the range, 0 to 100 unless you say otherwise. Pass your own numbers, so you don't have to turn them into percentages.

```vue demo
<!-- @wrapper -->
<dt-box inline-size="100p">
  <dt-stack gap="300">
    <dt-meter :value="18" :max="25" aria-label="Seats used" aria-valuetext="18 of 25 seats" />
    <dt-meter :value="3" :max="4" :segments="4" aria-label="Password strength" aria-valuetext="Good" />
  </dt-stack>
</dt-box>
```

### Size

`size` sets the thickness: `100`, `200` (the default), `300` or `400`, the same thicknesses as DtProgressBar.

The width comes from the container: a meter fills the space it's given, and segments share it equally. To make it narrower, size the element around it, for example with `<dt-box inline-size="50p">`. A meter has no width of its own, so inside a container that shrinks to fit its content, like a centered stack, give the container a width.

```vue demo
<!-- @wrapper -->
<dt-box inline-size="100p">
  <dt-stack gap="300">
    <dt-meter size="100" :value="60" aria-label="Storage used" />
    <dt-meter size="200" :value="60" aria-label="Storage used" />
    <dt-meter size="300" :value="60" aria-label="Storage used" />
    <dt-meter size="400" :value="60" aria-label="Storage used" />
    <dt-box inline-size="50p">
      <dt-meter size="400" :value="60" :segments="5" aria-label="Storage used" />
    </dt-box>
  </dt-stack>
</dt-box>
```

### Kind

`kind` sets the color of the filled part. The unfilled part stays the same.

```vue demo
<!-- @wrapper -->
<dt-box inline-size="100p">
  <dt-stack gap="200">
    <dt-text variant="code-sm">default</dt-text>
    <dt-meter :value="60" :segments="10" size="300" aria-label="Level" />
    <dt-text variant="code-sm">brand</dt-text>
    <dt-meter kind="brand" :value="60" :segments="10" size="300" aria-label="Level" />
    <dt-text variant="code-sm">critical</dt-text>
    <dt-meter kind="critical" :value="60" :segments="10" size="300" aria-label="Level" />
    <dt-text variant="code-sm">positive</dt-text>
    <dt-meter kind="positive" :value="60" :segments="10" size="300" aria-label="Level" />
    <dt-text variant="code-sm">warning</dt-text>
    <dt-meter kind="warning" :value="60" :segments="10" size="300" aria-label="Level" />
    <dt-text variant="code-sm">info</dt-text>
    <dt-meter kind="info" :value="60" :segments="10" size="300" aria-label="Level" />
  </dt-stack>
</dt-box>
```

### Right-to-left

In a right-to-left layout, the meter fills from the inline-start edge (aka right in RTL).

```vue demo
<!-- @wrapper -->
<dt-box inline-size="100p">
  <dt-stack dir="rtl" gap="300">
    <dt-meter :value="40" size="300" aria-label="Storage used" />
    <dt-meter :value="40" :segments="10" size="300" aria-label="Storage used" />
  </dt-stack>
</dt-box>
```

## Choosing the color in your own app

The meter can't know whether a high level is good news. A password that's 90% strong is great. Storage that's 90% full is a problem. The number is the same and the meaning is opposite, so your app decides, and passes the answer as `kind`. The meter has no thresholds of its own and never changes color by itself.

Put your cut-offs in a `computed` value, and return the `kind` and the words together so they can't disagree.

| `kind` | Use it when |
| --- | --- |
| `default` | The level is only information, with nothing good or bad about it. |
| `positive` | The level is where you want it, like a strong password. |
| `warning` | The level needs attention soon, like storage that's filling up. |
| `critical` | The level is a problem now, like storage that's nearly full or a very weak password. |
| `info` | The level is worth noticing but isn't a status, like usage in a plan summary. |
| `brand` | The level is part of a Dialpad-branded moment, like onboarding. |

### When high is good

A password's strength gets better as it rises.

```js
import { computed, ref } from 'vue';

const strength = ref(30); // your own score, 0 to 100

const strengthStatus = computed(() => {
  if (strength.value < 40) return { kind: 'critical', text: 'Weak' };
  if (strength.value < 70) return { kind: 'warning', text: 'Fair' };
  return { kind: 'positive', text: 'Strong' };
});
```

```vue demo
<dt-box inline-size="100p">
  <dt-stack gap="100">
    <dt-stack direction="row" gap="200" justify="space-between">
      <dt-text id="meter-strength-label" variant="label-md">Password strength</dt-text>
      <dt-text tone="secondary">{{ strengthStatus.text }}</dt-text>
    </dt-stack>
    <dt-meter
      :value="strength"
      :kind="strengthStatus.kind"
      :aria-valuetext="strengthStatus.text"
      aria-labelledby="meter-strength-label"
    />
    <dt-stack direction="row" gap="100">
      <dt-button size="100" kind="muted" importance="outlined" @click="strength = 30">30</dt-button>
      <dt-button size="100" kind="muted" importance="outlined" @click="strength = 60">60</dt-button>
      <dt-button size="100" kind="muted" importance="outlined" @click="strength = 90">90</dt-button>
    </dt-stack>
  </dt-stack>
</dt-box>
<!-- @code -->
<dt-text id="strength-label">Password strength</dt-text>
<dt-text>{{ strengthStatus.text }}</dt-text>
<dt-meter
  :value="strength"
  :kind="strengthStatus.kind"
  :aria-valuetext="strengthStatus.text"
  aria-labelledby="strength-label"
/>
```

### When high is bad

Storage gets worse as it fills, so the colors run the other way.

```js
import { computed, ref } from 'vue';

const used = ref(30); // gigabytes
const total = 100;

const storageStatus = computed(() => {
  const share = used.value / total;
  const amount = `${used.value} of ${total} GB used`;
  if (share >= 0.9) return { kind: 'critical', text: `${amount}, almost full` };
  if (share >= 0.75) return { kind: 'warning', text: `${amount}, filling up` };
  return { kind: 'default', text: amount };
});
```

```vue demo
<dt-box inline-size="100p">
  <dt-stack gap="100">
    <dt-stack direction="row" gap="200" justify="space-between">
      <dt-text id="meter-storage-label" variant="label-md">Storage</dt-text>
      <dt-text tone="secondary">{{ storageStatus.text }}</dt-text>
    </dt-stack>
    <dt-meter
      :value="used"
      :max="100"
      :kind="storageStatus.kind"
      :aria-valuetext="storageStatus.text"
      aria-labelledby="meter-storage-label"
    />
    <dt-stack direction="row" gap="100">
      <dt-button size="100" kind="muted" importance="outlined" @click="used = 30">30</dt-button>
      <dt-button size="100" kind="muted" importance="outlined" @click="used = 80">80</dt-button>
      <dt-button size="100" kind="muted" importance="outlined" @click="used = 95">95</dt-button>
    </dt-stack>
  </dt-stack>
</dt-box>
<!-- @code -->
<dt-text id="storage-label">Storage</dt-text>
<dt-text>{{ storageStatus.text }}</dt-text>
<dt-meter
  :value="used"
  :max="total"
  :kind="storageStatus.kind"
  :aria-valuetext="storageStatus.text"
  aria-labelledby="storage-label"
/>
```

### When to keep one color

Some levels aren't good or bad. A live microphone level only shows that sound is arriving and how loud it is, and it changes many times a second. Keep one `kind`, so the meter doesn't flash between colors. The same goes for any reading where your app has no real cut-off: don't invent one to add color.

### Color is never the only signal

Some people can't tell the colors apart, screen readers don't announce them, and forced colors mode replaces them. Whenever `kind` means something, say it in visible text next to the meter, and pass the same words as `aria-valuetext`, like both examples above.

## Behavior

### Out-of-range values

A value below `min` or above `max` logs a warning in development and is clamped to the range, including `aria-valuenow`. A missing value shows as empty too. If `max` isn't greater than `min`, like a storage total of 0 or `NaN`, the meter warns and shows as empty.

Leaving `max` undefined means 100, so wait until the real total has loaded before you show the meter.

### Ends of the range

A meter only looks empty at `min` and only looks full at `max`:

- A segmented meter lights the nearest number of pieces. Any value above `min` lights at least one, and any value below `max` leaves at least one unlit.
- A solid meter shows at least a dot for any value above `min`, and leaves a dot of track for any value below `max`.

```vue demo
<!-- @wrapper -->
<dt-box inline-size="100p">
  <dt-stack gap="300">
    <dt-meter :value="1" :segments="5" size="300" aria-label="Level" />
    <dt-meter :value="99" :segments="5" size="300" aria-label="Level" />
    <dt-meter :value="1" size="300" aria-label="Level" />
    <dt-meter :value="99" size="300" aria-label="Level" />
  </dt-stack>
</dt-box>
```

## Accessibility

- DtMeter renders one element with `role="meter"`, `aria-valuemin`, `aria-valuemax` and `aria-valuenow`. The pieces of a segmented meter are decoration: screen readers get one meter with one value.
- A name is required. Use `aria-labelledby` when a visible label exists, and `aria-label` otherwise. Name what's measured, like "Storage used", not the value. In development, the console logs a message when neither is set.
- Add `aria-valuetext` when the number alone doesn't tell the story: a word like "Good", a unit like "62 of 100 GB used", or a status you're showing with color.
- Never use a meter for loading or a task's progress. Screen readers would announce a level, not something under way. Use a [progress bar](progress-bar.md) or a [loader](loader.md).
- The meter isn't focusable and isn't a live region, so changes aren't announced. If a level crosses into a problem, like storage becoming full, announce that once in a `role="status"` region.
- In forced colors mode, the meter gets a `GrayText` outline and the filled part uses `Highlight`.

<script setup>
import { computed, ref } from 'vue';

const demoLevel = ref(50);
const setLevel = (v) => { demoLevel.value = Math.max(0, Math.min(100, v)); };

const strength = ref(30);
const strengthStatus = computed(() => {
  if (strength.value < 40) return { kind: 'critical', text: 'Weak' };
  if (strength.value < 70) return { kind: 'warning', text: 'Fair' };
  return { kind: 'positive', text: 'Strong' };
});

const used = ref(30);
const storageStatus = computed(() => {
  const amount = `${used.value} of 100 GB used`;
  if (used.value >= 90) return { kind: 'critical', text: `${amount}, almost full` };
  if (used.value >= 75) return { kind: 'warning', text: `${amount}, filling up` };
  return { kind: 'default', text: amount };
});
</script>

## Vue API

<component-vue-api component-name="meter" />

## Classes

<component-class-table component-name="meter" />
