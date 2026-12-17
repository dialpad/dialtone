---
title: Transition
description: Utilities for controlling how an element transitions in and out of states.
keywords: ["animation", "animate", "ease", "duration", "motion"]
---

## Adding a transition

Use `d-t` to add a transition to an element. It defaults to a duration of `.d-td50`, easing of `.d-ttf-in-out` (Glide), for all style properties. Override any of these with `d-td*` (e.g. `d-td200`) for a different duration, `d-ttf-*` (e.g. `d-ttf-out-quint`) for a different easing, or `d-tp-*` (e.g. `d-tp-bgc`) for a different property.

The durations and easings come from the [motion tokens](/tokens/) (`--dt-motion-duration-*` and `--dt-motion-easing-*`). The `--td*` and `--ttf-*` names these classes use are aliases of those tokens.

```vue demo
<dt-button kind="unstyled" class="d-p-200 d-bar-400 d-bgc-moderate h:d-bgc-critical h:d-bs-md h:d-fc-critical d-t">Hover me</dt-button>
```

## Changing transition duration

Use `d-td{n}` to change an element's `transition-duration` from its default `50ms` length. The available durations are 0, 50, 100, 150, 200 and 300 ms.

```vue demo
<!-- @wrapper -->
<dt-stack direction="row" gap="200">
  <dt-button kind="unstyled" class="d-p-200 d-bar-400 d-bgc-moderate h:d-bgc-critical h:d-bs-md h:d-fc-critical d-t d-td0  ">0ms</dt-button>
  <dt-button kind="unstyled" class="d-p-200 d-bar-400 d-bgc-moderate h:d-bgc-critical h:d-bs-md h:d-fc-critical d-t        ">50ms</dt-button>
  <dt-button kind="unstyled" class="d-p-200 d-bar-400 d-bgc-moderate h:d-bgc-critical h:d-bs-md h:d-fc-critical d-t d-td100">100ms</dt-button>
  <dt-button kind="unstyled" class="d-p-200 d-bar-400 d-bgc-moderate h:d-bgc-critical h:d-bs-md h:d-fc-critical d-t d-td150">150ms</dt-button>
  <dt-button kind="unstyled" class="d-p-200 d-bar-400 d-bgc-moderate h:d-bgc-critical h:d-bs-md h:d-fc-critical d-t d-td200">200ms</dt-button>
  <dt-button kind="unstyled" class="d-p-200 d-bar-400 d-bgc-moderate h:d-bgc-critical h:d-bs-md h:d-fc-critical d-t d-td300">300ms</dt-button>
</dt-stack>
```

## Changing transition easing

Use `d-ttf-{n}` to change an element's `transition-timing-function` (aka easing) from its default, Glide.

- **Glide** (`d-ttf-in-out`, the default): `cubic-bezier(0.43, 0, 0.47, 1)`. Symmetric and soft.
- **Quint** (`d-ttf-out-quint`): `cubic-bezier(0.22, 1, 0.36, 1)`. Fast start, long settle. Use it for elements that move in.

```vue demo
<!-- @wrapper -->
<dt-stack direction="row" gap="200">
  <dt-button kind="unstyled" class="d-p-200 d-bar-400 d-bgc-moderate h:d-bgc-critical h:d-bs-md h:d-fc-critical d-t d-td300 d-ttf-in-out    ">Glide (default)</dt-button>
  <dt-button kind="unstyled" class="d-p-200 d-bar-400 d-bgc-moderate h:d-bgc-critical h:d-bs-md h:d-fc-critical d-t d-td300 d-ttf-out-quint">Quint</dt-button>
</dt-stack>
```

### Deprecated easings

`d-ttf`, `d-ttf-in` and `d-ttf-out` are deprecated. They keep their curves but have no motion token, and the replacements are the nearest match, not an identical one.

| Class | Curve | Use instead |
| --- | --- | --- |
| `d-ttf` | `cubic-bezier(0.25, 0.1, 0.25, 1)` | `d-ttf-out-quint`, or `d-ttf-in-out` for a symmetric move |
| `d-ttf-in` | `cubic-bezier(0.9, 0, 0.65, 1)` | `d-ttf-in-out`. This curve is a strong ease-in and there is no ease-in token yet. |
| `d-ttf-out` | `cubic-bezier(0.35, 0, 0.1, 1)` | `d-ttf-out-quint`. It starts slower than Quint, so the feel changes. |

## Changing transition property

Use `d-tp-{n}` change an what items within an element are transitioned.

```vue demo
<!-- @wrapper -->
<dt-stack direction="row" gap="200">
  <dt-button kind="unstyled" class="d-p-200 d-bar-400 d-bgc-moderate h:d-bgc-critical h:d-bs-md h:d-fc-critical d-t d-td300 d-ttf-out-quint ">All</dt-button>
  <dt-button kind="unstyled" class="d-p-200 d-bar-400 d-bgc-moderate h:d-bgc-critical h:d-bs-md h:d-fc-critical d-t d-td300 d-ttf-out-quint h:d-o50 d-tp-o">Opacity</dt-button>
  <dt-button kind="unstyled" class="d-p-200 d-bar-400 d-bgc-moderate h:d-bgc-critical h:d-bs-md h:d-fc-critical d-t d-td300 d-ttf-out-quint d-tp-bs">Box shadow</dt-button>
  <dt-button kind="unstyled" class="d-p-200 d-bar-400 d-bgc-moderate h:d-bgc-critical h:d-bs-md h:d-fc-critical d-t d-td300 d-ttf-out-quint d-tp-bgc">Background</dt-button>
  <dt-button kind="unstyled" class="d-p-200 d-bar-400 d-bgc-moderate h:d-bgc-critical h:d-bs-md h:d-fc-critical d-t d-td300 d-ttf-out-quint d-tp-transform">Transform</dt-button>
  <dt-button kind="unstyled" class="d-p-200 d-bar-400 d-bgc-moderate h:d-bgc-critical h:d-bs-md h:d-fc-critical d-t d-td300 d-ttf-out-quint d-tp-colors">Colors</dt-button>
</dt-stack>
```

## Reduced motion

When the user has `prefers-reduced-motion: reduce` set, every motion duration token and every `--td*` alias becomes `0ms`. A transition built from them, including `d-t`, `d-td*` and `d-t-delay*`, jumps straight to the end state. A CSS animation built from them does not keep its last keyframe unless it sets `animation-fill-mode: forwards` or the element's own styles already match that end state.

A transition with zero duration and zero delay never fires `transitionend`. With a positive delay, such as `d-t d-td0 d-t-delay300`, it fires once the delay ends, but only when reduced motion is off. Under reduced motion `d-t-delay300` is also `0ms`, so the event never fires. Don't make script wait on that event for a token-driven transition; set the final state directly.

## Classes

<utility-class-table>
  <template #content>
    <tbody>
      <tr>
        <th scope="row" class="d-code--sm d-docsite-code">.d-t</th>
        <td class="d-code--sm">
          transition-duration: var(--td50);<br/>
          transition-property: all;<br/>
          transition-timing-function: var(--ttf-in-out);<br/>
          transition-delay: 0s;</td>
      </tr>
    </tbody>
    <tbody>
      <tr v-for="d in [0, 50, 100, 150, 200, 300]">
        <th scope="row" class="d-code--sm d-docsite-code">.d-td{{ d }}</th>
        <td class="d-code--sm">transition-duration: var(--td{{ d }}) !important;<br/>--td{{ d }} is var(--dt-motion-duration-{{ d }})</td>
      </tr>
    </tbody>
    <tbody>
      <tr>
        <th scope="row" class="d-code--sm d-docsite-code">.d-ttf-in-out</th>
        <td class="d-code--sm">transition-timing-function: var(--ttf-in-out) !important;<br/>--ttf-in-out is var(--dt-motion-easing-in-out) (Glide)</td>
      </tr>
      <tr>
        <th scope="row" class="d-code--sm d-docsite-code">.d-ttf-out-quint</th>
        <td class="d-code--sm">transition-timing-function: var(--ttf-out-quint) !important;<br/>--ttf-out-quint is var(--dt-motion-easing-out) (Quint)</td>
      </tr>
      <tr v-for="t in [['', 'ease', 'Use .d-ttf-out-quint, or .d-ttf-in-out for a symmetric move.'], ['-in', 'in', 'Use .d-ttf-in-out.'], ['-out', 'out', 'Use .d-ttf-out-quint.']]">
        <th scope="row">
          <dt-stack gap="50">
            <span class="d-code--sm d-docsite-code">.d-ttf{{ t[0] }}</span>
            <span><dt-badge type="critical" kind="label" text="Deprecated" /></span>
          </dt-stack>
        </th>
        <td class="d-code--sm">transition-timing-function: var(--ttf-{{ t[1] }}) !important;<br/>{{ t[2] }}</td>
      </tr>
    </tbody>
    <tbody>
      <tr v-for="p in ['all', 'o', 'bs', 'bgc', 'transform', 'colors']">
        <th scope="row" class="d-code--sm d-docsite-code">.d-tp-{{ p }}</th>
        <td class="d-code--sm">
          transition-property:
            <span v-if="p === 'o'">opacity</span>
            <span v-else-if="p === 'bs'">box-shadow</span>
            <span v-else-if="p === 'bgc'">background-color</span>
            <span v-else-if="p === 'colors'">background-color, border-color, color, fill, stroke</span>
            <span v-else>{{ p }}</span>
          !important;
        </td>
      </tr>
    </tbody>
    <tbody>
      <tr>
        <th scope="row">
          <dt-stack gap="50">
            <span class="d-code--sm d-docsite-code">.d-t-delay25</span>
            <span><dt-badge type="critical" kind="label" text="Deprecated" /></span>
          </dt-stack>
        </th>
        <td class="d-code--sm">transition-delay: var(--td25) !important;<br/>Use .d-t-delay50. Removed in the next major release.</td>
      </tr>
      <tr v-for="d in [50, 100, 150, 200, 300]">
        <th scope="row" class="d-code--sm d-docsite-code">.d-t-delay{{ d }}</th>
        <td class="d-code--sm">transition-delay: var(--td{{ d }}) !important;</td>
      </tr>
    </tbody>
  </template>
</utility-class-table>
