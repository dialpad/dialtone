---
title: Button
description: Interactive element for single-step actions.
status: ready
thumb: true
storybook: https://dialtone.dialpad.com/vue/?path=/story/components-button--default
figma_url: https://www.figma.com/design/W58r5BkO8qTw3vem9YieJd/DT9-Component-Library--Rebrand-2025-?node-id=19800-32233
keywords: ["btn","click","action","cta","d-button","DtButton","dt-button","clear","outline","ghost","muted"]
combinator: DtButton
---

## Usage

- `<button>` and link (`<a>`) HTML elements each describe a specific intent. Understanding the distinction is important: if it goes somewhere, it's a link (`<a>`). If an action occurs, use a Button (`<button>`). When you need **button styling with navigation behavior** (CTAs, toolbar actions that navigate), use DtButton's `href` or `to` props — see [Navigation](#navigation).
- Avoid using too many buttons on a page.
- Set the `type` attribute to define its purpose: `submit`, `button`, or `reset`. Browsers default to `submit` if it isn't defined, and that cannot be assumed as the preferred behavior.

<dialtone-usage>
<template #do>

- Conveying that an action that will occur when invoked.
- To trigger an action or behavior, such as submitting a form or spawning a [Modal](modal.md).

</template>
<template #dont>

- Avoid using to navigate between destinations, deferring to a [DtLink](link.md) instead. Exception: use DtButton with `href` or `to` when button styling is intentional (e.g. CTAs, toolbar actions).

</template>
</dialtone-usage>

## Writing guidelines

Button labels should be clear and predictable so users have confidence in their actions.

- Lead with a strong verb and use **verb + noun** structure except for common actions like "Done," "Close," "Cancel," or "OK"
- Should be sentence case
- Do not use punctuation
- Avoid unnecessary articles such as "the," "an," and "a."

<dialtone-usage>
<template #do>

- Add number
- Create menu

</template>
<template #dont>

- Add Number
- Create a menu

</template>
</dialtone-usage>

## Variants

`DtButton` provides three levels of `importance` for visual emphasis (`primary`, `outlined`, and `clear`) and five options for `kind` to communicate the action's meaning or styling context (`default`, `critical`, `positive`, `muted`, and `unstyled`).

Use `importance="primary"` for the main call to action and `kind="critical"` for destructive actions. Because `importance` defaults to `primary`, pair `kind="muted"` with `importance="outlined"` or `importance="clear"`. For an unstyled button, use [`kind="unstyled"`](#unstyled).

`kind="inverted"` is deprecated. Use the [v-dt-mode directive](mode-island.html#inverting) for inverted styling.

<ButtonVariantsTable></ButtonVariantsTable>

### Default

The base button should be the go-to button for most of your needs. When in doubt, use this style. To help provide clarity to users, it is generally recommended to use only one primary button style within a section or page.

<!-- @example {"id":"examples/button-default"} -->

```vue demo
<!-- @wrapper -->
<dt-stack direction="row" gap="100">
  <dt-button> Place Call </dt-button>
  <dt-button importance="outlined"> Place Call </dt-button>
  <dt-button importance="clear"> Place Call </dt-button>
</dt-stack>
```

### Critical

The critical button style is used to communicate critical or destructive actions such as deleting content, accounts, or canceling services.

```vue demo
<!-- @wrapper -->
<dt-stack direction="row" gap="100">
  <dt-button kind="critical"> Place Call </dt-button>
  <dt-button kind="critical" importance="outlined"> Place Call </dt-button>
  <dt-button kind="critical" importance="clear"> Place Call </dt-button>
</dt-stack>
```

### Positive

The positive button style is used to communicate positive, confirmatory, or success-related actions.

```vue demo
<!-- @wrapper -->
<dt-stack direction="row" gap="100">
  <dt-button kind="positive">Place Call</dt-button>
  <dt-button kind="positive" importance="outlined">Place Call</dt-button>
  <dt-button kind="positive" importance="clear">Place Call</dt-button>
</dt-stack>
```

### Muted

The muted button style is used to communicate non-primary actions for contexts in which the base style may not work
(e.g. colored backgrounds, validation components, etc).
This style's use should be rare. When in doubt, use the [default button style](#default).

```vue demo
<!-- @wrapper -->
<dt-stack direction="row" gap="100">
  <dt-button kind="muted" importance="clear"> Place Call </dt-button>
  <dt-button kind="muted" importance="outlined"> Place Call </dt-button>
</dt-stack>
```

### Disabled

```vue demo
<dt-stack gap="100">
  <dt-toggle v-model="isDisabled" :size="200" class="d-g-100 d-m-auto d-pbe-100">Disabled</dt-toggle>
  <dt-stack gap="100">
    <dt-stack gap="100" :direction="{ 'default': 'column', 'md': 'row' }">
      <dt-button :disabled="isDisabled"> Place Call </dt-button>
      <dt-button :disabled="isDisabled" importance="outlined"> Place Call </dt-button>
      <dt-button :disabled="isDisabled" importance="clear"> Place Call </dt-button>
    </dt-stack>
    <dt-stack gap="100" :direction="{ 'default': 'column', 'md': 'row' }">
      <dt-button :disabled="isDisabled" kind="critical"> Place Call </dt-button>
      <dt-button :disabled="isDisabled" kind="critical" importance="outlined"> Place Call </dt-button>
      <dt-button :disabled="isDisabled" kind="critical" importance="clear"> Place Call </dt-button>
    </dt-stack>
    <dt-stack gap="100" :direction="{ 'default': 'column', 'md': 'row' }">
      <dt-button :disabled="isDisabled" kind="positive">Place Call</dt-button>
      <dt-button :disabled="isDisabled" kind="positive" importance="outlined">Place Call</dt-button>
      <dt-button :disabled="isDisabled" kind="positive" importance="clear">Place Call</dt-button>
    </dt-stack>
    <dt-stack gap="100" :direction="{ 'default': 'column', 'md': 'row' }">
      <dt-button :disabled="isDisabled" kind="muted" importance="clear"> Place Call </dt-button>
      <dt-button :disabled="isDisabled" kind="muted" importance="outlined"> Place Call </dt-button>
    </dt-stack>
  </dt-stack>
</dt-stack>
<!-- @code -->
<dt-button disabled {props}>Place Call</dt-button>
```

Use the `disabled` attribute to prevent activation and remove the button from keyboard navigation. Use `d-btn--disabled` when you need disabled styling and control over where keyboard focus goes. When using the class, set `aria-disabled="true"` and prevent activation in JavaScript.

In the tooltip example below, the wrapper receives keyboard focus and exposes the action's name and disabled state. The inner button uses `disabled` to prevent activation and `aria-hidden="true"` so assistive technology presents the action once.

<!-- @example {"id":"examples/button-disabled-tooltip"} -->

```vue demo
<dt-stack
  gap="100"
  :direction="{ 'default': 'column', 'md': 'row' }"
>
  <!-- disabled attribute -->
  <dt-button disabled>Place Call (disabled attribute)</dt-button>
  <!-- disabled button with a tooltip -->
  <span
    v-dt-tooltip="`Tooltip example`"
    role="button"
    aria-label="Place Call (with tooltip)"
    aria-disabled="true"
    tabindex="0"
  >
    <dt-button disabled aria-hidden="true">Place Call (with tooltip)</dt-button>
  </span>
</dt-stack>
```

### Active

Buttons can be set to active state using the `active` prop or `.d-btn--active` Dialtone class.

```vue demo
<!-- @wrapper -->
<dt-stack
  gap="100"
  :direction="{ 'default': 'column', 'md': 'row' }"
>
  <dt-button importance="clear" active>Place Call</dt-button>
  <dt-button active>Place Call</dt-button>
  <dt-button kind="critical" importance="clear" active>Place Call</dt-button>
  <dt-button kind="positive" importance="clear" active>Place Call</dt-button>
  <dt-button kind="muted" importance="clear" active>Place Call</dt-button>
</dt-stack>
```

### Link

Buttons can be styled to match the appearance of a [DtLink](link.md) in situations for which you need the appearance of a link but require the behavior of a button. Using the `button` element provides a better accessibility experience.

```vue demo
<!-- @wrapper -->
<dt-stack
  gap="100"
  :direction="{ 'default': 'column', 'md': 'row' }"
>
  <dt-button link>Place Call</dt-button>
  <dt-button link linkKind="warning">Place Call</dt-button>
  <dt-button link linkKind="critical">Place Call</dt-button>
  <dt-button link linkKind="positive">Place Call</dt-button>
  <dt-button link linkKind="muted">Place Call</dt-button>
  <dt-button link disabled>Place Call</dt-button>
</dt-stack>
```

### Link no underline

This inverts the underline behavior. With `:link-underline="false"`, the link will not have an underline by default, but will show one on hover.

```vue demo
<!-- @wrapper -->
<dt-stack
  gap="100"
  :direction="{ 'default': 'column', 'md': 'row' }"
>
  <dt-button link :link-underline="false">Place Call</dt-button>
  <dt-button link linkKind="critical" :link-underline="false">Place Call</dt-button>
</dt-stack>
```

<!--
<DtLink
  to="/components/link.md"
  :underline="false"
  class="
    d-d-block
    d-ba
    d-bc-subtle
    d-bar-400
    d-fc-secondary
    h:d-td-none
    h:d-fc-primary
    d-py-100
    d-px-200
    h:d-bgc-secondary-opaque
    d-wmx-500
    d-my-100
  "
>
  <DtStack direction="row" gap="150">
    <dt-icon class="d-fc-muted" name="component" :size="viewport.pick({ default: '300', md: '400' })" />
    <DtStack class="d-fl1">
      <dt-text as="h3" kind="headline" size="200">DtLink</dt-text>
      <dt-text as="p" kind="body" size="200">Related component</dt-text>
    </DtStack>
    <dt-icon class="d-fc-muted" name="arrow-right" size="400" />
  </DtStack>
</DtLink>
-->

### Unstyled

The unstyled button removes all default Dialtone styling while preserving the semantic HTML `<button>` element and maintaining proper button behavior and accessibility.

```vue demo
<dt-button kind="unstyled">Place Call</dt-button>
```

### Inverted

> [!WARNING] Deprecated
> `kind="inverted"` has been deprecated. Use the [v-dt-mode directive](mode-island.html#inverting) instead, or [DtModeIsland](mode-island.html#dtmodeisland-component).

Use the [v-dt-mode directive](mode-island.html#inverting) in place of `kind="inverted"` on the component element. The previous `inverted` variant of DtButton was limited to a single presentation style. The directive now makes every combination available as an inverted style.

```vue demo
<dt-stack gap="100">
  <dt-toggle v-model="isInverted" :size="200" class="d-g-100 d-m-auto d-pbe-100">Inverted</dt-toggle>
  <dt-stack gap="100">
    <dt-stack gap="100" :direction="{ 'default': 'column', 'md': 'row' }">
      <dt-button v-dt-mode:invert="isInverted"> Place Call </dt-button>
      <dt-button v-dt-mode:invert="isInverted" importance="outlined"> Place Call </dt-button>
      <dt-button v-dt-mode:invert="isInverted" importance="clear"> Place Call </dt-button>
    </dt-stack>
    <dt-stack gap="100" :direction="{ 'default': 'column', 'md': 'row' }">
      <dt-button v-dt-mode:invert="isInverted" kind="critical"> Place Call </dt-button>
      <dt-button v-dt-mode:invert="isInverted" kind="critical" importance="outlined"> Place Call </dt-button>
      <dt-button v-dt-mode:invert="isInverted" kind="critical" importance="clear"> Place Call </dt-button>
    </dt-stack>
    <dt-stack gap="100" :direction="{ 'default': 'column', 'md': 'row' }">
      <dt-button v-dt-mode:invert="isInverted" kind="positive">Place Call</dt-button>
      <dt-button v-dt-mode:invert="isInverted" kind="positive" importance="outlined">Place Call</dt-button>
      <dt-button v-dt-mode:invert="isInverted" kind="positive" importance="clear">Place Call</dt-button>
    </dt-stack>
    <dt-stack gap="100" :direction="{ 'default': 'column', 'md': 'row' }">
      <dt-button v-dt-mode:invert="isInverted" kind="muted" importance="clear"> Place Call </dt-button>
      <dt-button v-dt-mode:invert="isInverted" kind="muted" importance="outlined"> Place Call </dt-button>
    </dt-stack>
  </dt-stack>
</dt-stack>
<!-- @code -->
<dt-button v-dt-mode:invert {props}>Place Call</dt-button>
```

## Navigation

DtButton can render as an `<a>` or `<router-link>` for cases where you need button styling with navigation behavior.

- **Navigating within the app?** Use `to`. Renders `<router-link>` for client-side navigation without page reloads.
- **Linking to an external site?** Use `href`. Renders `<a>` for standard browser navigation.
- **Triggering an action?** Use neither. Renders `<button>` (default).

A disabled `to` or `href` button renders without its destination, so no left, middle or modified click navigates, and its `click` and `auxclick` listeners don't run. It looks the same as a disabled `<button>` with the same props.

### href

Pass `href` to render as an `<a>` element. Use `target="_blank"` and `rel="noopener noreferrer"` for external links.

```vue demo
<dt-button
  href="https://dialtone.dialpad.com"
  target="_blank"
  rel="noopener noreferrer"
  kind="muted"
  importance="outlined"
  :size="200"
>
  <template #endIcon="{ iconSize }">
    <dt-icon-external-link :size="iconSize" />
  </template>
  Dialtone
</dt-button>
<!-- @code -->
<script setup>
import { DtButton } from '@dialpad/dialtone/vue';
import { DtIconExternalLink } from '@dialpad/dialtone-icons/vue';
</script>

<template>
  <dt-button
    href="https://dialtone.dialpad.com"
    target="_blank"
    rel="noopener noreferrer"
    kind="muted"
    importance="outlined"
    :size="200"
  >
    <template #endIcon="{ iconSize }">
      <dt-icon-external-link :size="iconSize" />
    </template>
    Dialtone
  </dt-button>
</template>
```

### to

Pass `to` to render as `<router-link>` for internal client-side SPA navigation. Use `replace` to navigate without adding a history entry. `to` requires vue-router: without it, DtButton renders an `<a>` without a destination and warns in development.

```vue demo
<dt-button to="/" kind="default" :size="100">
  Home
</dt-button>
```

### Migration

If you have existing `<a class="d-btn">` or `<router-link class="d-btn">` workarounds, replace them with DtButton props:

```vue code-only
<!-- Before: raw <a> with manual d-btn classes -->
<a
  class="d-btn d-btn--primary d-btn--outlined d-btn--sm"
  href="<https://example.com>"
  target="_blank"
  rel="noopener noreferrer"
>
  Link text
</a>

<!-- After: DtButton with href prop -->
<dt-button
  href="<https://example.com>"
  target="_blank"
  rel="noopener noreferrer"
  importance="outlined"
  :size="200"
>
  Link text
</dt-button>
```

```vue code-only
<!-- Before: raw <router-link> with manual d-btn classes -->
<router-link
  class="d-btn d-btn--primary d-btn--sm"
  :to="roomPath"
>
  Join room
</router-link>

<!-- After: DtButton with to prop -->
<dt-button :to="roomPath" :size="200">
  Join room
</dt-button>
```

## Sizes

The default button size is `300`, but does not need to be explicitly specified.

```vue demo
<!-- @wrapper -->
<dt-stack
  gap="100"
  :direction="{ 'default': 'column', 'md': 'row' }"
>
  <dt-button :size="100" kind="muted" importance="outlined">
    Call
    <template #startIcon="{ iconSize }">
      <dt-icon-phone :size="iconSize" />
    </template>
  </dt-button>
  <dt-button :size="200" kind="muted" importance="outlined">
    Call
    <template #startIcon="{ iconSize }">
      <dt-icon-phone :size="iconSize" />
    </template>
  </dt-button>
  <dt-button kind="muted" importance="outlined">
    Call
    <template #startIcon="{ iconSize }">
      <dt-icon-phone :size="iconSize" />
    </template>
  </dt-button>
  <dt-button :size="400" kind="muted" importance="outlined">
    Call
    <template #startIcon="{ iconSize }">
      <dt-icon-phone :size="iconSize" />
    </template>
  </dt-button>
  <dt-button :size="500" kind="muted" importance="outlined">
    Call
    <template #startIcon="{ iconSize }">
      <dt-icon-phone :size="iconSize" />
    </template>
  </dt-button>
</dt-stack>
```

## Icon support

> [!INFO] Note
> `startIcon` and `endIcon` slots replace the previous `icon` slot and `icon-position` prop, which are deprecated and will be sunset.

### Start and end

Place icons before and/or after inline of the label with `startIcon` and `endIcon` slots.

```vue demo
<!-- @wrapper -->
<dt-stack direction="row" gap="100">
  <span>
    <dt-button importance="outlined">
      <template #startIcon="{ iconSize }">
        <dt-icon-phone :size="iconSize" />
      </template>
      Label
    </dt-button>
  </span>
  <span>
    <dt-button importance="outlined">
      Label
      <template #endIcon="{ iconSize }">
        <dt-icon-arrow-right :size="iconSize" />
      </template>
    </dt-button>
  </span>
  <span>
    <dt-button importance="outlined">
      <template #startIcon="{ iconSize }">
        <dt-icon-phone :size="iconSize" />
      </template>
      Label
      <template #endIcon="{ iconSize }">
        <dt-icon-arrow-right :size="iconSize" />
      </template>
    </dt-button>
  </span>
</dt-stack>
```

### Top and bottom

Place icons above or below the label with `blockStartIcon` and `blockEndIcon` slots.

```vue demo
<!-- @wrapper -->
<dt-stack
  gap="100"
  :direction="{ 'default': 'column', 'md': 'row' }"
>
  <dt-button importance="outlined">
    <template #blockStartIcon="{ iconSize }">
      <dt-icon-phone
        :size="iconSize"
      />
    </template>
    Label
  </dt-button>
  <dt-button importance="outlined">
    <template #blockEndIcon="{ iconSize }">
      <dt-icon-phone
        :size="iconSize"
      />
    </template>
    Label
  </dt-button>
</dt-stack>
```

### Icon only

Icon-only buttons are commonly used for toggling actions, navigation, or closing UI elements.

```vue demo
<!-- @wrapper -->
<dt-stack
  gap="300"
  :direction="{ 'default': 'column', 'md': 'row' }"
>
  <dt-stack direction="row" gap="100">
    <dt-button v-dt-tooltip="`Tooltip`" kind="muted" importance="clear">
      <template #startIcon="{ iconSize }">
        <dt-icon-phone
          :size="iconSize"
        />
      </template>
    </dt-button>
    <dt-button v-dt-tooltip="`Tooltip`" kind="muted" importance="outlined">
      <template #startIcon="{ iconSize }">
        <dt-icon-phone
          :size="iconSize"
        />
      </template>
    </dt-button>
  </dt-stack>
  <dt-stack direction="row" gap="100">
    <dt-button v-dt-tooltip="`Tooltip`" importance="clear">
      <template #startIcon="{ iconSize }">
        <dt-icon-phone
          :size="iconSize"
        />
      </template>
    </dt-button>
    <dt-button v-dt-tooltip="`Tooltip`" importance="outlined">
      <template #startIcon="{ iconSize }">
        <dt-icon-phone
          :size="iconSize"
        />
      </template>
    </dt-button>
    <dt-button v-dt-tooltip="`Tooltip`">
      <template #startIcon="{ iconSize }">
        <dt-icon-phone
          :size="iconSize"
        />
      </template>
    </dt-button>
  </dt-stack>
  <dt-stack direction="row" gap="100">
    <dt-button v-dt-tooltip="`Tooltip`" kind="critical" importance="clear">
      <template #startIcon="{ iconSize }">
        <dt-icon-phone
          :size="iconSize"
        />
      </template>
    </dt-button>
    <dt-button v-dt-tooltip="`Tooltip`" kind="critical" importance="outlined">
      <template #startIcon="{ iconSize }">
        <dt-icon-phone
          :size="iconSize"
        />
      </template>
    </dt-button>
    <dt-button v-dt-tooltip="`Tooltip`" kind="critical">
      <template #startIcon="{ iconSize }">
        <dt-icon-phone
          :size="iconSize"
        />
      </template>
    </dt-button>
  </dt-stack>
  <dt-stack direction="row" gap="100">
    <dt-button v-dt-tooltip="`Tooltip`" importance="clear" kind="positive">
      <template #startIcon="{ iconSize }">
        <dt-icon-phone
          :size="iconSize"
        />
      </template>
    </dt-button>
    <dt-button v-dt-tooltip="`Tooltip`" importance="outlined" kind="positive">
      <template #startIcon="{ iconSize }">
        <dt-icon-phone
          :size="iconSize"
        />
      </template>
    </dt-button>
    <dt-button v-dt-tooltip="`Tooltip`" kind="positive">
      <template #startIcon="{ iconSize }">
        <dt-icon-phone
          :size="iconSize"
        />
      </template>
    </dt-button>
  </dt-stack>
</dt-stack>
```

#### Circle

The following styles are available as a circle shape.

<!-- @example {"key":"circle"} -->

```vue demo
<!-- @wrapper -->
<dt-stack
  gap="300"
  :direction="{ 'default': 'column', 'md': 'row' }"
>
  <dt-stack direction="row" gap="100">
    <dt-button v-dt-tooltip="`Tooltip`" circle kind="muted" importance="clear">
      <template #startIcon="{ iconSize }">
        <dt-icon-phone
          :size="iconSize"
        />
      </template>
    </dt-button>
    <dt-button v-dt-tooltip="`Tooltip`" circle kind="muted" importance="outlined">
      <template #startIcon="{ iconSize }">
        <dt-icon-phone
          :size="iconSize"
        />
      </template>
    </dt-button>
  </dt-stack>
  <dt-stack direction="row" gap="100">
    <dt-button v-dt-tooltip="`Tooltip`" circle kind="critical" importance="clear">
      <template #startIcon="{ iconSize }">
        <dt-icon-phone
          :size="iconSize"
        />
      </template>
    </dt-button>
    <dt-button v-dt-tooltip="`Tooltip`" circle kind="critical" importance="outlined">
      <template #startIcon="{ iconSize }">
        <dt-icon-phone
          :size="iconSize"
        />
      </template>
    </dt-button>
    <dt-button v-dt-tooltip="`Tooltip`" circle kind="critical">
      <template #startIcon="{ iconSize }">
        <dt-icon-phone
          :size="iconSize"
        />
      </template>
    </dt-button>
  </dt-stack>
  <dt-stack direction="row" gap="100">
    <dt-button v-dt-tooltip="`Tooltip`" circle importance="clear" kind="positive">
      <template #startIcon="{ iconSize }">
        <dt-icon-phone
          :size="iconSize"
        />
      </template>
    </dt-button>
    <dt-button v-dt-tooltip="`Tooltip`" circle importance="outlined" kind="positive">
      <template #startIcon="{ iconSize }">
        <dt-icon-phone
          :size="iconSize"
        />
      </template>
    </dt-button>
    <dt-button v-dt-tooltip="`Tooltip`" circle kind="positive">
      <template #startIcon="{ iconSize }">
        <dt-icon-phone
          :size="iconSize"
        />
      </template>
    </dt-button>
  </dt-stack>
</dt-stack>
```

## Loading

Loading buttons are useful for communicating a delay between the button interaction and its action taking place. Every button style can accept the loading button class, though we only provide a few possible examples. When `loading` is true, DtButton replaces the label with a spinner animation, indicating an async operation (such as form submit) is in progress. The spinner is centered within the button and the button remains disabled until loading is false.

### Replace button label

The width of the button remains determined by the length of the label, which is visually hidden in this state.

```vue demo
<dt-stack gap="200" align="center">
  <dt-toggle :size="200" v-model="loading" class="d-g-100">
    Loading
  </dt-toggle>
  <dt-stack
    gap="300"
    :direction="{ 'default': 'column', 'md': 'row' }"
  >
    <dt-stack direction="row" gap="100">
      <dt-button :loading="loading"> Place Call </dt-button>
      <dt-button v-dt-tooltip="`Tooltip`" :loading="loading">
        <template #startIcon>
          <dt-icon-phone
            size="300"
          />
        </template>
      </dt-button>
      <dt-button v-dt-tooltip="`Tooltip`" circle :loading="loading">
        <template #startIcon>
          <dt-icon-phone
            size="300"
          />
        </template>
      </dt-button>
    </dt-stack>
    <dt-stack direction="row" gap="100">
      <dt-button kind="muted" importance="outlined" :loading="loading"> Place Call </dt-button>
      <dt-button kind="muted" importance="outlined" v-dt-tooltip="`Tooltip`" :loading="loading">
        <template #startIcon>
          <dt-icon-phone
            size="300"
          />
        </template>
      </dt-button>
      <dt-button kind="muted" importance="outlined" v-dt-tooltip="`Tooltip`" circle :loading="loading">
        <template #startIcon>
          <dt-icon-phone
            size="300"
          />
        </template>
      </dt-button>
    </dt-stack>
  </dt-stack>
</dt-stack>
<!-- @code -->
<dt-button loading> Place Call </dt-button>
```

### With label

```vue demo
<dt-stack
  gap="100"
  direction="row"
>
<dt-button
  :size="100"
>
  Validating
  <template #endIcon="{ iconSize }">
    <dt-loader
      :size="iconSize"
    />
  </template>
</dt-button>
<dt-button
  :size="200"
>
  Validating
  <template #endIcon="{ iconSize }">
    <dt-loader
      :size="iconSize"
    />
  </template>
</dt-button>
<dt-button
  :size="300"
>
  Validating
  <template #endIcon="{ iconSize }">
    <dt-loader
      :size="iconSize"
    />
  </template>
</dt-button>
<dt-button
  :size="400"
>
  Validating
  <template #endIcon="{ iconSize }">
    <dt-loader
      :size="iconSize"
    />
  </template>
</dt-button>
</dt-stack>
<!-- @code -->
<dt-button>
  Validating
  <template #endIcon="{ iconSize }">
    <dt-loader :size="iconSize" />
  </template>
</dt-button>
```

## Leading & trailing

Use the `#leading` and `#trailing` slots to render freeform content at the start or end of a button — outside the label area but inside the button's border. Common use cases include badges, count indicators, or keyboard shortcut hints. Use `leading-class` and `trailing-class` to add padding or styling to the slot containers.

> [!INFO] Info
> This is not to be confused with the icon slots (`#startIcon`, `#endIcon`, `#blockStartIcon`, `#blockEndIcon`), which are specifically for icons. `leading` and `trailing` are essentially freeform.

### Leading

```vue demo
<dt-button kind="muted" importance="outlined" leading-class="d-pis-150">
  Caution
  <template #leading>
    <span class="d-bgc-critical-strong d-bar-300 d-size-8px"></span>
  </template>
</dt-button>
```

### Trailing

```vue demo
<dt-button :size="200" kind="muted" importance="outlined" trailing-class="d-pie-25">
  Copy
  <template #startIcon="{ iconSize }">
    <dt-icon-copy :size="iconSize" />
  </template>
  <template #trailing>
    <dt-keyboard-shortcut shortcut="{cmd}+C" />
  </template>
</dt-button>
```

## Split button

> [!INFO]
> [DtSplitButton](split-button.html) is its own component containing multiple DtButtons.

```vue demo-only
<dt-split-button
  end-tooltip-text="More calling options"
>
  Place call
  <template #dropdownList>
    <dt-list-item role="menuitem" navigation-type="arrow-keys"> Option 1 </dt-list-item>
    <dt-list-item role="menuitem" navigation-type="arrow-keys"> Option 2 </dt-list-item>
    <dt-list-item role="menuitem" navigation-type="arrow-keys"> Option 3 </dt-list-item>
  </template>
</dt-split-button>
```

## Branded

We provide the following branded buttons for log-in and sign-up workflows.

```vue demo
<!-- @wrapper -->
<dt-stack
  gap="100"
  :direction="{ 'default': 'column', 'md': 'row' }"
>
  <button class="d-btn d-btn--brand d-btn--google d-w100p" type="button"><span class="d-btn__icon"><dt-icon-google-glyph /></span><span class="d-btn__label">Log in with Google</span></button>
  <button class="d-btn d-btn--brand d-btn--o365 d-w100p" type="button"><span class="d-btn__icon"><dt-icon-office-365 /></span><span class="d-btn__label">Log in with Office365</span></button>
  <button class="d-btn d-btn--brand d-btn--linkedin d-w100p" type="button"><span class="d-btn__icon"><dt-icon-linkedin /></span><span class="d-btn__label">Log in with LinkedIn</span></button>
</dt-stack>
```

## Accessibility

- Choosing between Link and Button elements is paramount for screenreaders to inform the user what will occur. For example: will it go somewhere (Link) or will something happen (Button)?
- Do not rely on color alone to convey the intent of the button. Defer to the button text as primary way to convey the buttons intent.
- Display a visible focus state when users tab to them.
- Use standard semantic usage of HTML elements.
- Be aware of how screenreaders handle buttons and links differently. For example, both the `Enter` and `Space` keys triggers a button, while links are triggered only by the `Enter` key.
- If it is a button type while focused:
  - Pressing the `Enter` or `Space` key should trigger the action.
  - Pressing the `Tab` key moves focus to the next focusable element.
  - Pressing the `Shift+Tab` key moves focus to the previous focusable element.
- When using DtButton with `href` or `to`, the component handles Spacebar activation. A disabled `href` or `to` button drops its destination and sets `aria-disabled="true"` and `tabindex="-1"`; a disabled `to` button also states `role="link"`, because an anchor without `href` has no link role. `role="button"` isn't added, because the element navigates rather than performing an in-page action.

## Vue API

<component-vue-api component-name="button" />

## Classes

<component-class-table component-name="button"></component-class-table>

<script setup>
import {
  DtIconExternalLink,
  DtIconPhone,
  DtIconArrowRight,
  DtIconCopy,
  DtIconGoogleGlyph,
  DtIconOffice365,
  DtIconLinkedin,
} from '@dialpad/dialtone-icons/vue';
import { ref } from 'vue';
import ButtonVariantsTable from '@baseComponents/ButtonVariantsTable.vue';
import { useViewportBreakpoints } from '@composables/useViewportBreakpoints.js';

const viewport = useViewportBreakpoints();
const isDisabled = ref(true);
const loading = ref(true);
const isInverted = ref(true);
</script>
