---
title: Loader
description: Animated indicator for indeterminate loading or progress.
status: ready
thumb: true
storybook: https://dialtone.dialpad.com/vue/?path=/story/components-loader--default
keywords: ["spinner", "loading", "progress", "d-loader", "DtLoader", "dt-loader", "activity indicator", "spin", "dots", "dot loader"]
combinator: DtLoader
---

## Loader, skeleton or progress

**Use DtLoader when:**

- You need a simple, generic loading indicator
- Loading time is short and the operation can't report progress
- You want to indicate that a process is running without showing layout structure
- You need a compact loading indicator for buttons, small components, or overlays

**Use [DtSkeleton](/components/skeleton.html) when:**

- Content is expected to take more than a few hundred milliseconds to load on average
- You want to show the approximate layout and structure of content being loaded
- Loading complex lists, cards, or detailed content where users benefit from seeing the expected layout
- You need to maintain visual hierarchy during loading states

**Use [DtProgressBar](/components/progress-bar.html) or [DtProgressCircle](/components/progress-circle.html) when:**

- The operation can report how far along it is, like an upload or an import. Start them `indeterminate` and set `value` when the first value arrives.

## Variants

### Default

The base loader should be the go-to loader for most of your needs. When in doubt, use this style.

<!-- @example {"id":"examples/loader-default"} -->

```vue demo
<dt-loader></dt-loader>
```

### Spinner

The circular spinner from earlier versions of Dialtone. Use `kind="spinner"` only where a placement still needs it.

For an operation that will report progress, use an indeterminate [DtProgressCircle](/components/progress-circle.html) instead. It can switch to a value without being replaced.

```vue demo
<dt-loader kind="spinner"></dt-loader>
```

## Sizes

The base loader size is 24px and should be used in most cases.

<!-- @example {"id":"examples/loader-sizes"} -->

```vue demo
<dt-stack
  gap="200"
  :direction="{ 'default': 'column', 'md': 'row' }"
>
  <dt-loader size="100"></dt-loader>
  <dt-loader size="200"></dt-loader>
  <dt-loader size="300"></dt-loader>
  <dt-loader size="400"></dt-loader>
  <dt-loader size="500"></dt-loader>
  <dt-loader size="600"></dt-loader>
  <dt-loader size="700"></dt-loader>
  <dt-loader size="800"></dt-loader>
</dt-stack>
<!-- @code -->
<dt-loader size="100|200|300|400|500|600|700|800"></dt-loader>
```

## Color

The loader inherits the text color of its parent through `currentColor`, so inside a [Button](/components/button.html) it matches the button's text. To recolor it, add a color utility class such as `d-fc-critical` to the loader or a parent element, or set the `--loader-color-dot` custom property.

## Accessibility

- The loader has `role="img"` and a localized accessible name ("loading" in English) by default. Use `aria-label` for a custom name or `aria-labelledby` to reference visible loading text.
- Use `aria-hidden="true"` when nearby content already communicates the loading state. Explicit `role="none"` or `role="presentation"` also omits the loader's `aria-label`.
- Caller-provided roles are preserved. The loader does not create a live region; the containing interface controls loading announcements.
- When the user prefers reduced motion, the loader stops moving and gently pulses in opacity instead. This applies to both the dots and the spinner.

## Vue API

<component-vue-api component-name="loader" />
