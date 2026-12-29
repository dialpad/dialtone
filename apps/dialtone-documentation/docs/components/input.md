---
title: Input
description: Text field for entering short or long-form values.
last_updated: "2026-12-22"
status: ready
thumb: true
storybook: https://dialtone.dialpad.com/vue/?path=/story/components-input--default
figma_url: https://www.figma.com/design/W58r5BkO8qTw3vem9YieJd/DT9-Component-Library--Rebrand-2025-?node-id=25665-5366
keywords: ["text field", "form field", "textbox", "text box", "d-input", "DtInput", "dt-input", "text input", "form input", "autosize textarea", "number input", "stepper", "step buttons", "plus minus", "quantity"]
combinator: DtInput
---

## Usage

This component combines both the `input` and `textarea` elements as options within a single component. Its default presentation includes a paired text `label`.

<dialtone-usage>
<template #do>

- If you can't reasonably predict a user's answer to a prompt and there might be wide variability in users' answers.
- When using another type of input will make answering more difficult. For example, birthdays and other known dates are easier to type in than they are to select from a calendar picker.
- When users want to be able to paste in a response.
</template>

<template #dont>

- When users are choosing from a specific set of options. Consider [Select](select-menu.md), [Radio](radio.md), or [Checkbox](checkbox.md).
</template>

</dialtone-usage>

### Best practices

- The length of the text input provides a hint to users as to how much text to enter.
- Only show error validation messages or stylings after a user has interacted with a particular field.
- Do not use placeholder text (i.e. `placeholder` attribute) in place of an accessible `label`.
- Consider the type of content a user may enter to aid mobile device entry; mobile devices typically surface a keyboard UI attuned to the type. For example, type="tel" will surface a [phone keyboard](http://html5doctor.com/html5-forms-input-types/#input-tel).

## Sizes

We offer different sizes for instances in which the interface requires a smaller or larger input. In general, though, use the base `300` (medium) size input as much as possible, especially in forms.

```vue demo
<!-- @wrapper -->
<div class="d-d-grid d-g-200 d-g-cols2">
  <dt-input :size="100" type="text" label="Extra Small" placeholder="Placeholder" />
  <dt-input :size="100" type="textarea" label="Extra Small" placeholder="Placeholder" />
  <dt-input :size="200" type="text" label="Small" placeholder="Placeholder" />
  <dt-input :size="200" type="textarea" label="Small" placeholder="Placeholder" />
  <dt-input :size="300" type="text" label="Medium" placeholder="Placeholder" />
  <dt-input :size="300" type="textarea" label="Medium" placeholder="Placeholder" />
  <dt-input :size="400" type="text" label="Large" placeholder="Placeholder" />
  <dt-input :size="400" type="textarea" label="Large" placeholder="Placeholder" />
  <dt-input :size="500" type="text" label="Extra large" placeholder="Placeholder" />
  <dt-input :size="500" type="textarea" label="Extra large" placeholder="Placeholder" />
</div>
```

## Examples

### Base styles

An input is normally paired with a label, but there are times when it can be used without a label.  Placeholder text should primarily be used as a content prompt and only provided when needed.

```vue demo
<!-- @wrapper -->
<div class="d-d-grid d-g-200 d-g-cols3">
  <dt-input label="Label" placeholder="Placeholder" />
  <dt-input label="Label" model-value="Value" />
  <dt-input label="Label" placeholder="Placeholder" disabled />
  <dt-input label="Label" placeholder="Placeholder" type="textarea" />
  <dt-input label="Label" type="textarea" model-value="Value" />
  <dt-input label="Label" placeholder="Placeholder" type="textarea" disabled />
</div>
```

### With description text

```vue demo
<!-- @wrapper -->
<div class="d-d-grid d-g-200 d-g-cols2">
  <dt-input label="Label" description="Helpful description text" placeholder="Placeholder"/>
  <dt-input label="Label" description="Helpful description text" type="textarea" placeholder="Placeholder"/>
</div>
```

### With description below the field

Set `description-position="blockEnd"` to show the description below the field and above validation messages. The description stays inside the label, so moving it doesn't remove it from the field's accessible name. A length hint moves with it.

```vue demo
<!-- @wrapper -->
<div class="d-d-grid d-g-200 d-g-cols2">
  <dt-input label="Label" description="Helpful description text" description-position="blockEnd" placeholder="Placeholder"/>
  <dt-input label="Label" description="Helpful description text" description-position="blockEnd" type="textarea" placeholder="Placeholder"/>
</div>
```

### With validation states

Provides feedback to the user based on their interaction, or lack thereof, with an input. When a DtInput has an error message, it displays a red border to indicate the invalid state. The red border and error message appear when you pass a message with `type: "critical"` to the `messages` prop. Success states show a green border, and warnings show a yellow border.

```vue demo
<!-- @wrapper -->
<div class="d-d-grid d-g-200 d-g-cols3">
  <dt-input label="Label" type="email" model-value="Value" :messages="[messages.critical]"/>
  <dt-input label="Label" type="email" model-value="Value" :messages="[messages.positive]"/>
  <dt-input label="Label" type="email" model-value="Value" :messages="[messages.warning]"/>
  <dt-input label="Label" type="textarea" model-value="Value" :messages="[messages.critical]"/>
  <dt-input label="Label" type="textarea" model-value="Value" :messages="[messages.positive]"/>
  <dt-input label="Label" type="textarea" model-value="Value" :messages="[messages.warning]"/>
</div>
```

### With multiple validation messages

```vue demo
<dt-input label="Label" type="email" model-value="Value" :messages="multipleMessages" />
```

### With maximum length validation

Adds validation for the input length. Make sure to provide the following props:

- `currentLength`: the current character length that the user has entered into the input. This must be input manually as sometimes characters do not count as 1 character. For example an emoji could take up many characters in the input, but should only count as 1 character. If you don't pass `currentLength`, the component will use a built-in length calculation.
- `validate`: should be an object with the validation rules to apply to the input. Maximum length validation is supported with the following configuration:

```js
length: {
  // describes the maximum length allowed and shown in the label
  description: string,        // Required
  // maximum length allowed to enter
  max: number,                // Required
  // message to show in the warning or error validation message
  message: string,            // Required
  // length from which the validation message will be shown as a warning,
  // when the maximum length is reached, the validation message will be shown as an error
  warn: number,               // Optional
  // set maxlength attribute, defaults to false
  limitMaxLength: boolean,    // Optional
},
```

If the input is invalid due to the validation, the validation message will be shown even when the input lost focus, otherwise the validation message will be hidden when the user unfocuses the input.

```vue demo
<dt-input
  model-value="Value"
  label="Label"
  placeholder="placeholder"
  :validate="{
    length: {
      description: 'Max 25 characters.',
      message: 'Max 25 characters allowed.',
      max: 25,
      warn: 15,
      limitMaxLength: false,
    }
  }"
/>
```

### With custom maximum length validation message

```vue demo
<dt-input
  model-value="Value"
  label="Label"
  placeholder="placeholder"
  :validate="validate()"
/>
```

```js
const validateData = {
  length: {
    description: 'Max 25 characters.',
    max: 25,
    warn: 15,
    limitMaxLength: false,
  }
};

const validationMessage = () => {
  const remainingCharacters = validateData.length.max - currentLength.value.length;

  if (remainingCharacters < 0) {
    return `${Math.abs(remainingCharacters)} characters over limit`;
  } else {
    return `${remainingCharacters} characters left`;
  }
};

const validate = () => {
  return {
    length: {
      ...validateData.length,
      message: validationMessage(),
    }
  };
};
```

### Search

Use `type="search"` with a clear button in the `icon` slot. When the input is not empty, the clear button will render and will clear the input field when triggered.

```vue demo
<dt-input
  aria-label="Search items"
  placeholder="Search Items"
  type="search"
  model-value="Search Value"
>
  <template #startIcon="{ iconSize }">
    <dt-icon-search :size="iconSize" />
  </template>
  <template v-if="inputSearchValue.length !== 0" #endIcon="{ clear }">
    <dt-stack class="d-pie-25">
      <dt-button
        v-dt-tooltip="'Clear search'"
        kind="muted"
        importance="clear"
        :size="100"
        aria-label="Clear search"
        @click="clear"
      >
        <template #startIcon="{ iconSize }">
          <dt-icon-close :size="iconSize" />
        </template>
      </dt-button>
    </dt-stack>
  </template>
</dt-input>
```

### Auto-grow

Add `auto-grow` to a textarea so it grows and shrinks with its content, from a minimum of one line. A long placeholder can make it taller. Set `min-rows` to start taller, and `max-rows` to cap the height; the field scrolls past that. Without `max-rows`, there's no limit. If `min-rows` is larger than `max-rows`, `min-rows` wins. While auto-grow is active, `rows` is ignored, the field can't be resized by hand, and an end icon sits beside the text.

Auto-grow uses the CSS `field-sizing` property. Browsers without it show the standard textarea.

```vue demo
<dt-box inline-size="100p">
  <dt-stack gap="200">
    <dt-input label="No limit" type="textarea" placeholder="Grows with no limit" auto-grow :min-rows="2" />
    <dt-input label="Six-line limit" type="textarea" placeholder="Grows up to six lines" auto-grow :min-rows="2" :max-rows="6" />
  </dt-stack>
</dt-box>
<!-- @code -->
<dt-input label="No limit" type="textarea" placeholder="Grows with no limit" auto-grow :min-rows="2" />
<dt-input label="Six-line limit" type="textarea" placeholder="Grows up to six lines" auto-grow :min-rows="2" :max-rows="6" />
```

### Resize handle

A textarea can be resized by hand. Set `:resizable="false"` to remove the handle. It has no effect with `auto-grow`, even in browsers that fall back to the standard, resizable textarea, or on other input types.

```vue demo
<dt-box inline-size="100p">
  <dt-input label="Fixed height" type="textarea" placeholder="Can't be resized" :resizable="false" />
</dt-box>
<!-- @code -->
<dt-input label="Fixed height" type="textarea" placeholder="Can't be resized" :resizable="false" />
```

## Step buttons

Add `step-buttons` to a `type="number"` field to show minus and plus buttons inside it, in place of the browser's arrows. `step-buttons` (or `step-buttons="end"`) puts both at the end. `step-buttons="split"` puts minus at the start and plus at the end, with the number centered. Your own `startIcon` and `endIcon` content stays where it is, next to the buttons.

A press moves the value by `step`, within `min` and `max`, as the arrow keys do (by 1 when `step` is `any`). Holding a button repeats after 400ms, and stops on release, when the pointer leaves the button, or at a limit. `input` fires on every step and `change` once when the press ends. Both buttons are disabled when the field is `disabled` or `readonly`.

The buttons take room from the number. To show four digits, keep the field at least this wide:

| `size`        | `100` | `200` | `300` | `400` | `500` |
| ------------- | ----- | ----- | ----- | ----- | ----- |
| Minimum width | 80px  | 100px | 120px | 150px | 170px |

```vue demo
<dt-box inline-size="100p">
  <dt-stack gap="300">
    <dt-input label="Seats" type="number" step-buttons model-value="3" min="0" max="10" />
    <dt-input label="Guests" type="number" step-buttons="split" model-value="2" min="1" max="8" />
    <dt-input label="Duration in hours" type="number" step-buttons model-value="1.5" step="0.5" min="0.5" />
  </dt-stack>
</dt-box>
<!-- @code -->
<dt-input v-model="seats" label="Seats" type="number" step-buttons min="0" max="10" />
<dt-input v-model="guests" label="Guests" type="number" step-buttons="split" min="1" max="8" />
<dt-input v-model="hours" label="Duration in hours" type="number" step-buttons step="0.5" min="0.5" />
```

### Step button accessibility

- The buttons are not in the Tab order. Keyboard users change the value with the up and down arrow keys or by typing.
- Each button's accessible name includes the field's label, such as "Increase Seats". Pass `label` and set `:show-label="false"` to hide the label visually.
- A mouse press focuses the field. A tap doesn't, so the on-screen keyboard stays closed.
- At sizes `100` and `200` the buttons are 14px and 20px, under the 24px minimum target size in WCAG 2.2. Use size `300` or larger where people mostly tap them.

## Icon support

```vue demo
<!-- @wrapper -->
<div class="d-d-grid d-g-200 d-g-cols3">
  <dt-input label="Start icon" type="text" placeholder="Placeholder">
    <template #startIcon="{ iconSize }">
      <dt-icon-send :size="iconSize" />
    </template>
  </dt-input>
  <dt-input label="End icon" type="text" placeholder="Placeholder">
    <template #endIcon="{ iconSize }">
      <dt-icon-lock :size="iconSize" />
    </template>
  </dt-input>
  <dt-input label="Start and End icon" type="text" placeholder="Placeholder">
    <template #startIcon="{ iconSize }">
      <dt-icon-send :size="iconSize" />
    </template>
    <template #endIcon="{ iconSize }">
      <dt-icon-lock :size="iconSize" />
    </template>
  </dt-input>
  <dt-input label="Start icon" type="textarea" placeholder="Placeholder">
    <template #startIcon="{ iconSize }">
      <dt-icon-send :size="iconSize" />
    </template>
  </dt-input>
  <dt-input label="End icon" type="textarea" placeholder="Placeholder">
    <template #endIcon="{ iconSize }">
      <dt-icon-lock :size="iconSize" />
    </template>
  </dt-input>
  <dt-input label="Start and End icon" type="textarea" placeholder="Placeholder">
    <template #startIcon="{ iconSize }">
      <dt-icon-send :size="iconSize" />
    </template>
    <template #endIcon="{ iconSize }">
      <dt-icon-lock :size="iconSize" />
    </template>
  </dt-input>
</div>
```

### Icon sizes

Each Text Input size has a default icon size, keeping it proportional. While rare, customizing the icon size is possible.

```vue demo
<!-- @wrapper -->
<dt-stack gap="200" class="d-w100p">
  <dt-input label="Medium input with smallest icon" type="text" placeholder="Placeholder" :size="300">
    <template #startIcon>
      <dt-icon-box-select size="100" />
    </template>
    <template #endIcon>
      <dt-icon-box-select size="100" />
    </template>
  </dt-input>
  <dt-input label="Extra large input with medium icon" type="text" placeholder="Placeholder" :size="500">
    <template #startIcon>
      <dt-icon-box-select size="200" />
    </template>
    <template #endIcon>
      <dt-icon-box-select size="200" />
    </template>
  </dt-input>
  <dt-input label="Medium textarea with large icon" type="textarea" placeholder="Placeholder" :size="400">
    <template #startIcon>
      <dt-icon-box-select size="500" />
    </template>
  </dt-input>
</dt-stack>
```

## Label size

The label text size is automatically derived from the component's `size` prop. Use the `label-size` prop to override this when you need a different label size independent of the input size. For example, the default label size for a `:size="300"` input is `300`, but you can override it from `100` to `400`.

```vue demo
<!-- @wrapper -->
<dt-stack gap="200" class="d-w100p">
  <dt-input label="Extra small label" placeholder="Placeholder" :label-size="100" />
  <dt-input label="Small label" placeholder="Placeholder" :label-size="200" />
  <dt-input label="Medium label (default)" placeholder="Placeholder" :label-size="300" />
  <dt-input label="Large label" placeholder="Placeholder" :label-size="400" />
</dt-stack>
<!-- @code -->
<dt-input label="Extra small label" placeholder="Placeholder" :label-size="100" />
```

## Label strength

Override the label font weight independently of the label size. Valid values are `bold`, `semibold`, `medium`, and `normal`.

```vue demo
<!-- @wrapper -->
<dt-stack gap="200" class="d-w100p">
  <dt-input label="Bold label" placeholder="Placeholder" label-strength="bold" />
  <dt-input label="Semibold label" placeholder="Placeholder" label-strength="semibold" />
  <dt-input label="Medium label" placeholder="Placeholder" label-strength="medium" />
  <dt-input label="Normal label" placeholder="Placeholder" label-strength="normal" />
</dt-stack>
<!-- @code -->
<dt-input label="Label" placeholder="Placeholder" label-strength="bold|semibold|medium|normal" />
```

## Accessibility

- Make sure the `label` `for` attribute match the input `id`.
- Avoiding removing `labels`. Labelled inputs are user-friendly.
- Avoid relying on placeholder text as a substitute for a `label`.
- If the input is a required field, use the `aria-required` property and use the validation message for input errors.
- Input with validation errors should have `aria-describedby` with the `id` of the validation message.
- Placeholder text should not include critical information. Use description text for any information that helps the user successfully interact with the input.

<script setup>
import {
  DtIconSearch,
  DtIconClose,
  DtIconSend,
  DtIconLock,
  DtIconBoxSelect,
} from '@dialpad/dialtone-icons/vue';
import { ref } from 'vue';

const inputValue = ref('');
const inputSearchValue = ref('Some text');

const messages = {
  warning: { "message": "Warning validation message", "type": "warning" },
  critical: { "message": "Critical validation message", "type": "critical" },
  positive: { "message": "Positive validation message", "type": "positive" },
};

const multipleMessages = [
  { message: 'This is the first message', type: 'critical' },
  { message: 'This is the second message', type: 'critical' },
  { message: 'This is the third message', type: 'critical' },
];

const validateData = {
  length: {
    description: 'Max 25 characters.',
    max: 25,
    warn: 15,
    limitMaxLength: false,
  }
};

const validationMessage = () => {
  const remainingCharacters = validateData.length.max - inputValue.value.length;

  if (remainingCharacters < 0) {
    return `${Math.abs(remainingCharacters)} characters over limit`;
  } else {
    return `${remainingCharacters} characters left`;
  }
};

const validate = () => {
  return {
    length: {
      ...validateData.length,
      message: validationMessage(),
    }
  };
};
</script>

## Vue API

<component-vue-api component-name="input" />

## Classes

<component-class-table component-name="input"></component-class-table>
