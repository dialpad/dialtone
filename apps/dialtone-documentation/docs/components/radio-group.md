---
title: Radio group
description: Related radio options for choosing a single value.
status: ready
thumb: true
storybook: https://dialtone.dialpad.com/vue/?path=/story/components-radio-group--default
keywords: ["radio buttons","radio options","form fields","d-radio-group","DtRadioGroup","dt-radio-group"]
combinator: DtRadioGroup
---

## Usage

Use a radio group when people choose one of a few short, self-explanatory options, like a billing period or a notification sound, in a form. All the options stay visible, and the group's legend asks the question.

When each option needs more than a one-line hint, such as a status, a price or an image, before someone can choose, use [choice cards](choice-card.md) (`DtChoiceCardGroup`) instead: the same single choice, with room around each option. For a one-line hint, use DtRadio `description`.

### Choosing a selection control

| The question you're asking | Use |
| --- | --- |
| Pick one of 2 to 6 options that each need explaining, and the choice shapes what comes next | [DtChoiceCardGroup](choice-card.md) (choice cards) |
| Pick any of 2 to 8 options that each need explaining | [DtChoiceCardGroup](choice-card.md) with `multiple` |
| Pick one of 2 to 5 short labels that switch a view right away | [DtSegmentedControl](segmented-control.md) |
| Pick one of a few short, self-explanatory options in a dense form | [DtRadioGroup](radio-group.md) |
| Pick one of a few options, each with a one-line hint, in a dense form | [DtRadioGroup](radio-group.md) with DtRadio `description` |
| Pick any of a few short options in a dense form | [DtCheckboxGroup](checkbox-group.md) |
| Pick from many options, or keep them out of the way until asked | [DtSelectMenu](select-menu.md), [DtCombobox](combobox.md) or [DtComboboxMultiSelect](combobox-multi-select.md) |
| Turn one thing on or off | [DtToggle](toggle.md) or [DtCheckbox](checkbox.md) |
| Narrow a list of results | [DtFilterPill](filter-pill.md) or [DtChip](chip.md) |

## Variants

### Default

```vue demo
<dt-radio-group
  model-value=""
  name="fruits-radio-group-01"
  legend="Fruits"
>
  <dt-radio value="apple"><span >Apple</span></dt-radio>
  <dt-radio value="banana"><span >Banana</span></dt-radio>
  <dt-radio value="other"><span >Other</span></dt-radio>
</dt-radio-group>
```

### With options

Passing in Radio components programmatically using an options object.

```vue demo
<dt-radio-group
  v-model="selectedFruits"
  name="fruits-radio-group"
  legend="Fruits"
>
  <dt-radio
    v-for="option in options"
    :key="option.value"
    :value="option.value"
  >
    <span>{{ option.label }}</span>
  </dt-radio>
</dt-radio-group>
```

### Without legend

When no legend is provided it is expected that an `aria-label` is passed into the component.

```vue demo
<dt-radio-group
  name="fruits-radio-group"
  aria-label="Fruits"
>
  <dt-radio value="pear">Pear</dt-radio>
  <dt-radio value="kiwi">Kiwi</dt-radio>
</dt-radio-group>
```

### With slotted legend

The legend can also be passed by slot.

```vue demo
<dt-radio-group
  name="fruits-radio-group"
>
  <dt-radio value="pear">Pear</dt-radio>
  <dt-radio value="kiwi">Kiwi</dt-radio>
  <template #legend>
    Fruits
  </template>
</dt-radio-group>
```

### With event hander

The event handler is only needed if you need to do additional processing. The v-model is automatically updated.

```vue demo
<dt-radio-group
  v-model="selectedFruits"
  name="fruits-radio-group"
  legend="Fruits"
  @update:model-value="onInput"
>
  <dt-radio value="pear">Pear</dt-radio>
  <dt-radio value="kiwi">Kiwi</dt-radio>
</dt-radio-group>
```

### Required

`required` puts native `required` on every radio in the group, so a form can't submit until one is chosen and assistive technology announces each radio as required. Set it on the group, not on each radio. Browsers treat radios that share a `name` and a form as one question, so give each group in a form its own `name`. In a required group the group owns the radios' custom validity, so don't call `setCustomValidity` on them. A checked radio that is disabled doesn't count as an answer. It adds no visible marker: name the requirement in the legend or show an error with `messages`.

```vue demo
<dt-radio-group
  name="fruits-radio-group-required"
  legend="Pick a fruit"
  required
>
  <dt-radio value="pear">Pear</dt-radio>
  <dt-radio value="kiwi">Kiwi</dt-radio>
</dt-radio-group>
```

### With validation states

```vue demo
<!-- @wrapper -->
<dt-stack gap="200">
  <div>
    <dt-radio-group
      name="radio-group-with-positive-message"
      legend="With Positive Message"
      :messages='[{"message":"Positive validation message","type":"positive"}]'
    >
      <dt-radio value="apple"><span >Apple</span></dt-radio>
      <dt-radio value="banana"><span >Banana</span></dt-radio>
      <dt-radio value="other"><span >Other</span></dt-radio>
    </dt-radio-group>
  </div>
  <div>
    <dt-radio-group
      name="radio-group-with-warning-message"
      legend="With Warning Message"
      :messages='[{"message":"Warning validation message","type":"warning"}]'
    >
      <dt-radio value="apple"><span >Apple</span></dt-radio>
      <dt-radio value="banana"><span >Banana</span></dt-radio>
      <dt-radio value="other"><span >Other</span></dt-radio>
    </dt-radio-group>
  </div>
  <div>
    <dt-radio-group
      name="radio-group-with-critical-message"
      legend="With Critical Message"
      :messages='[{"message":"Critical validation message","type":"critical"}]'
    >
      <dt-radio value="apple"><span >Apple</span></dt-radio>
      <dt-radio value="banana"><span >Banana</span></dt-radio>
      <dt-radio value="other"><span >Other</span></dt-radio>
    </dt-radio-group>
  </div>
</dt-stack>
```

## Accessibility

Radio Groups are typically paired with a legend which identifies the group. If no legend is provided then it is expected
that an `aria-label` will be given in order to provide an invisible label to screen readers.

<script setup>
import { ref } from 'vue';
const options = [
  { label: 'Apple', value: 'apple' },
  { label: 'Banana', value: 'banana' },
  { label: 'Other', value: 'other' }
];
const selectedFruits = ref('apple');

const onInput = () => {};

</script>

## Vue API

<component-vue-api component-name="radiogroup" />
